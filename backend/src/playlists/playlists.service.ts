import {
    BadRequestException,
    ForbiddenException,
    Injectable,
    NotFoundException,
} from '@nestjs/common';
import { DataSource, type EntityManager } from 'typeorm';
import { User } from '../users/entities/user.entity.js';
import {
    type AddTrackDto,
    type CreatePlaylistDto,
    type SetCollaboratorDto,
    type UpdatePlaylistDto,
} from './dto/playlist.dto.js';
import { CollaboratorRole, PlaylistCollaborator } from './entities/playlist-collaborator.entity.js';
import { PlaylistTrack } from './entities/playlist-track.entity.js';
import { Playlist, PlaylistVisibility } from './entities/playlist.entity.js';

export type PlaylistRole = 'OWNER' | 'EDITOR' | 'VIEWER' | null;

const MAX_TRACKS = 500;

export function resolveRole(
    playlist: Pick<Playlist, 'ownerId'>,
    userId: string,
    collaboratorRole: CollaboratorRole | null,
): PlaylistRole
{
    if (playlist.ownerId === userId)
        return 'OWNER';
    return collaboratorRole;
}

export function canView(playlist: Pick<Playlist, 'visibility'>, role: PlaylistRole): boolean
{
    return playlist.visibility === PlaylistVisibility.PUBLIC || role !== null;
}

export function canEdit(role: PlaylistRole): boolean
{
    return role === 'OWNER' || role === 'EDITOR';
}

// Ramène une position demandée dans [0, max]
export function clampPosition(position: number, max: number): number
{
    return Math.max(0, Math.min(position, max));
}

@Injectable()
export class PlaylistsService
{
    constructor(private readonly dataSource: DataSource) {}

    private async roleOf(m: EntityManager, playlist: Playlist, userId: string): Promise<PlaylistRole>
    {
        if (playlist.ownerId === userId)
            return 'OWNER';
        const collab = await m.findOne(PlaylistCollaborator, {
            where: { playlistId: playlist.id, userId },
        });
        return resolveRole(playlist, userId, collab?.role ?? null);
    }

    // Charge la playlist, 404 si absente OU invisible (on ne révèle pas l'existence d'une playlist privée).
    private async loadVisible(m: EntityManager, id: string, userId: string, lock = false)
    {
        const playlist = await m.findOne(Playlist, {
            where: { id },
            ...(lock ? { lock: { mode: 'pessimistic_write' as const } } : {}),
        });
        if (!playlist)
            throw new NotFoundException('Playlist not found');
        const role = await this.roleOf(m, playlist, userId);
        if (!canView(playlist, role))
            throw new NotFoundException('Playlist not found');
        return { playlist, role };
    }

    // Toute mutation de pistes passe ici : transaction + verrou de ligne => éditions concurrentes sérialisées.
    private async mutateTracks<T>(
        id: string,
        userId: string,
        fn: (m: EntityManager, playlist: Playlist) => Promise<T>,
    ): Promise<T>
    {
        return this.dataSource.transaction(async (m) =>
        {
            const { playlist, role } = await this.loadVisible(m, id, userId, true);
            if (!canEdit(role))
                throw new ForbiddenException('You cannot edit this playlist');
            const result = await fn(m, playlist);
            await m.update(Playlist, { id }, { version: () => '"version" + 1', updatedAt: () => 'now()' });
            return result;
        });
    }

    async create(userId: string, dto: CreatePlaylistDto)
    {
        return this.dataSource.getRepository(Playlist).save({
            ownerId: userId,
            name: dto.name,
            description: dto.description ?? null,
            visibility: dto.visibility ?? PlaylistVisibility.PRIVATE,
        });
    }

    // Mes playlists + celles où je suis invité + les publiques
    async list(userId: string)
    {
        return this.dataSource
            .getRepository(Playlist)
            .createQueryBuilder('p')
            .leftJoin(PlaylistCollaborator, 'c', 'c."playlistId" = p.id AND c."userId" = :userId', { userId })
            .where('p."ownerId" = :userId OR c.id IS NOT NULL OR p.visibility = :pub', {
                userId,
                pub: PlaylistVisibility.PUBLIC,
            })
            .orderBy('p."updatedAt"', 'DESC')
            .limit(100)
            .getMany();
    }

    async get(id: string, userId: string)
    {
        return this.dataSource.transaction(async (m) =>
        {
            const { playlist, role } = await this.loadVisible(m, id, userId);
            const tracks = await m.find(PlaylistTrack, {
                where: { playlistId: id },
                order: { position: 'ASC' },
            });
            const collaborators = role === 'OWNER'
                ? await m.find(PlaylistCollaborator, { where: { playlistId: id } })
                : [];
            return { ...playlist, role, tracks, collaborators };
        });
    }

    async update(id: string, userId: string, dto: UpdatePlaylistDto)
    {
        return this.dataSource.transaction(async (m) =>
        {
            const { playlist, role } = await this.loadVisible(m, id, userId, true);
            if (role !== 'OWNER')
                throw new ForbiddenException('Only the owner can change playlist settings');
            Object.assign(playlist, {
                ...(dto.name !== undefined && { name: dto.name }),
                ...(dto.description !== undefined && { description: dto.description }),
                ...(dto.visibility !== undefined && { visibility: dto.visibility }),
            });
            return m.save(Playlist, playlist);
        });
    }

    async remove(id: string, userId: string): Promise<void>
    {
        await this.dataSource.transaction(async (m) =>
        {
            const { playlist, role } = await this.loadVisible(m, id, userId, true);
            if (role !== 'OWNER')
                throw new ForbiddenException('Only the owner can delete the playlist');
            await m.delete(Playlist, { id: playlist.id });
        });
    }

    async addTrack(id: string, userId: string, dto: AddTrackDto)
    {
        return this.mutateTracks(id, userId, async (m) =>
        {
            const count = await m.count(PlaylistTrack, { where: { playlistId: id } });
            if (count >= MAX_TRACKS)
                throw new BadRequestException(`A playlist holds at most ${MAX_TRACKS} tracks`);
            return m.save(PlaylistTrack, {
                playlistId: id,
                position: count,
                provider: dto.provider,
                externalId: dto.externalId,
                title: dto.title,
                artist: dto.artist ?? null,
                durationSec: dto.durationSec ?? null,
                addedById: userId,
            });
        });
    }

    async removeTrack(id: string, trackId: string, userId: string): Promise<void>
    {
        await this.mutateTracks(id, userId, async (m) =>
        {
            const track = await m.findOne(PlaylistTrack, { where: { id: trackId, playlistId: id } });
            if (!track)
                throw new NotFoundException('Track not found');
            await m.delete(PlaylistTrack, { id: trackId });
            await m
                .createQueryBuilder()
                .update(PlaylistTrack)
                .set({ position: () => '"position" - 1' })
                .where('"playlistId" = :id AND "position" > :pos', { id, pos: track.position })
                .execute();
        });
    }

    async moveTrack(id: string, trackId: string, userId: string, position: number)
    {
        return this.mutateTracks(id, userId, async (m) =>
        {
            const track = await m.findOne(PlaylistTrack, { where: { id: trackId, playlistId: id } });
            if (!track)
                throw new NotFoundException('Track not found');
            const count = await m.count(PlaylistTrack, { where: { playlistId: id } });
            const target = clampPosition(position, count - 1);
            const from = track.position;
            if (target === from)
                return track;
            const qb = m.createQueryBuilder().update(PlaylistTrack);
            if (target > from)
                await qb
                    .set({ position: () => '"position" - 1' })
                    .where('"playlistId" = :id AND "position" > :from AND "position" <= :target', { id, from, target })
                    .execute();
            else
                await qb
                    .set({ position: () => '"position" + 1' })
                    .where('"playlistId" = :id AND "position" >= :target AND "position" < :from', { id, from, target })
                    .execute();
            await m.update(PlaylistTrack, { id: trackId }, { position: target });
            return { ...track, position: target };
        });
    }

    async setCollaborator(id: string, userId: string, dto: SetCollaboratorDto)
    {
        return this.dataSource.transaction(async (m) =>
        {
            const { role } = await this.loadVisible(m, id, userId, true);
            if (role !== 'OWNER')
                throw new ForbiddenException('Only the owner can manage collaborators');
            if (dto.userId === userId)
                throw new BadRequestException('The owner is already a collaborator');
            if (!(await m.exists(User, { where: { id: dto.userId } })))
                throw new NotFoundException('User not found');
            await m.upsert(
                PlaylistCollaborator,
                { playlistId: id, userId: dto.userId, role: dto.role },
                ['playlistId', 'userId'],
            );
            return { playlistId: id, userId: dto.userId, role: dto.role };
        });
    }

    async removeCollaborator(id: string, userId: string, targetUserId: string): Promise<void>
    {
        await this.dataSource.transaction(async (m) =>
        {
            const { role } = await this.loadVisible(m, id, userId, true);
            // Le propriétaire retire n'importe qui ; un collaborateur peut se retirer lui-même.
            if (role !== 'OWNER' && targetUserId !== userId)
                throw new ForbiddenException('Only the owner can remove other collaborators');
            await m.delete(PlaylistCollaborator, { playlistId: id, userId: targetUserId });
        });
    }
}

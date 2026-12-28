import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { DataSource, type EntityManager, In } from 'typeorm';
import { Friendship, FriendshipStatus } from '../friends/entities/friendship.entity.js';
import { PlaylistCollaborator } from '../playlists/entities/playlist-collaborator.entity.js';
import { PlaylistTrack } from '../playlists/entities/playlist-track.entity.js';
import { Playlist, PlaylistVisibility } from '../playlists/entities/playlist.entity.js';
import { type PlayerCommandDto, PlayerAction, type RegisterDeviceDto } from './dto/delegation.dto.js';
import { Delegation } from './entities/delegation.entity.js';
import { Device } from './entities/device.entity.js';
import { PlayerSession, PlayerStatus } from './entities/player-session.entity.js';

export type PlayerState = Pick<PlayerSession, 'trackIndex' | 'status' | 'positionMs'>;

// Transitions pures (sans I/O) : testées unitairement. trackCount = nombre de pistes de la playlist chargée.
export function reduceTransport(
    state: PlayerState,
    action: PlayerAction.PLAY | PlayerAction.PAUSE | PlayerAction.NEXT | PlayerAction.PREVIOUS | PlayerAction.SEEK,
    trackCount: number,
    positionMs = 0,
): PlayerState
{
    if (trackCount <= 0)
        throw new BadRequestException('Load a playlist with tracks first');
    switch (action)
    {
        case PlayerAction.PLAY:
            return { ...state, status: PlayerStatus.PLAYING };
        case PlayerAction.PAUSE:
            return { ...state, status: PlayerStatus.PAUSED };
        case PlayerAction.SEEK:
            return { ...state, positionMs };
        case PlayerAction.NEXT:
            return { ...state, trackIndex: Math.min(state.trackIndex + 1, trackCount - 1), positionMs: 0 };
        case PlayerAction.PREVIOUS:
            return { ...state, trackIndex: Math.max(state.trackIndex - 1, 0), positionMs: 0 };
    }
}

@Injectable()
export class DelegationService
{
    constructor(private readonly dataSource: DataSource) {}

    // ---- Appareils -------------------------------------------------------
    registerDevice(userId: string, dto: RegisterDeviceDto)
    {
        return this.dataSource.getRepository(Device).save({ ownerId: userId, name: dto.name, platform: dto.platform });
    }

    listDevices(userId: string)
    {
        return this.dataSource.getRepository(Device).find({ where: { ownerId: userId }, order: { createdAt: 'ASC' } });
    }

    async removeDevice(userId: string, deviceId: string): Promise<void>
    {
        const res = await this.dataSource.getRepository(Device).delete({ id: deviceId, ownerId: userId });
        if (!res.affected)
            throw new NotFoundException('Device not found');
    }

    // ---- Délégations -----------------------------------------------------
    private async areFriends(m: EntityManager, a: string, b: string): Promise<boolean>
    {
        return m.exists(Friendship, {
            where: [
                { requesterId: a, addresseeId: b, status: FriendshipStatus.ACCEPTED },
                { requesterId: b, addresseeId: a, status: FriendshipStatus.ACCEPTED },
            ],
        });
    }

    async grant(ownerId: string, delegateId: string)
    {
        if (ownerId === delegateId)
            throw new BadRequestException('You cannot delegate to yourself');
        return this.dataSource.transaction(async (m) =>
        {
            if (!(await this.areFriends(m, ownerId, delegateId)))
                throw new ForbiddenException('You can only delegate to friends');
            await m.upsert(Delegation, { ownerId, delegateId }, ['ownerId', 'delegateId']);
            return { ownerId, delegateId };
        });
    }

    // L'owner retire un délégué, ou le délégué renonce lui-même.
    async revoke(callerId: string, ownerId: string, delegateId: string): Promise<void>
    {
        if (callerId !== ownerId && callerId !== delegateId)
            throw new ForbiddenException('Not allowed');
        await this.dataSource.transaction(async (m) =>
        {
            await m.delete(Delegation, { ownerId, delegateId });
            // Si le son sortait sur un appareil du délégué, on le débranche
            const devices = await m.find(Device, { where: { ownerId: delegateId }, select: { id: true } });
            if (devices.length)
                await m.update(PlayerSession, { ownerId, activeDeviceId: In(devices.map((d) => d.id)) }, { activeDeviceId: null, status: PlayerStatus.PAUSED });
        });
    }

    async listDelegations(userId: string)
    {
        const repo = this.dataSource.getRepository(Delegation);
        const [granted, received] = await Promise.all([
            repo.find({ where: { ownerId: userId } }),
            repo.find({ where: { delegateId: userId } }),
        ]);
        return {
            granted: granted.map((d) => ({ userId: d.delegateId })),
            received: received.map((d) => ({ userId: d.ownerId })),
        };
    }

    // ---- Session de lecture ---------------------------------------------
    private async assertCanControl(m: EntityManager, callerId: string, ownerId: string): Promise<void>
    {
        if (callerId === ownerId)
            return;
        if (!(await m.exists(Delegation, { where: { ownerId, delegateId: callerId } })))
            throw new ForbiddenException('You are not allowed to control this player');
    }

    private async lockSession(m: EntityManager, ownerId: string): Promise<PlayerSession>
    {
        await m.createQueryBuilder().insert().into(PlayerSession).values({ ownerId }).orIgnore().execute();
        return m.findOneOrFail(PlayerSession, { where: { ownerId }, lock: { mode: 'pessimistic_write' } });
    }

    private async view(m: EntityManager, s: PlayerSession)
    {
        const tracks = s.playlistId
            ? await m.find(PlaylistTrack, { where: { playlistId: s.playlistId }, order: { position: 'ASC' } })
            : [];
        const delegates = await m.find(Delegation, { where: { ownerId: s.ownerId } });
        const devices = await m.find(Device, {
            where: { ownerId: In([s.ownerId, ...delegates.map((d) => d.delegateId)]) },
            order: { createdAt: 'ASC' },
        });
        return { ...s, trackCount: tracks.length, currentTrack: tracks[s.trackIndex] ?? null, devices };
    }

    async getSession(callerId: string, ownerId: string)
    {
        return this.dataSource.transaction(async (m) =>
        {
            await this.assertCanControl(m, callerId, ownerId);
            const s = await m.findOne(PlayerSession, { where: { ownerId } })
                ?? m.create(PlayerSession, { ownerId, playlistId: null, trackIndex: 0, status: PlayerStatus.PAUSED, positionMs: 0, activeDeviceId: null, revision: 1, updatedById: null, updatedAt: new Date() });
            return this.view(m, s);
        });
    }

    async command(callerId: string, ownerId: string, dto: PlayerCommandDto)
    {
        return this.dataSource.transaction(async (m) =>
        {
            await this.assertCanControl(m, callerId, ownerId);
            const s = await this.lockSession(m, ownerId);

            if (dto.action === PlayerAction.LOAD)
            {
                if (!dto.playlistId)
                    throw new BadRequestException('playlistId is required');
                await this.assertPlaylistPlayable(m, dto.playlistId, ownerId);
                Object.assign(s, { playlistId: dto.playlistId, trackIndex: 0, positionMs: 0, status: PlayerStatus.PAUSED });
            }
            else if (dto.action === PlayerAction.SET_DEVICE)
            {
                if (!dto.deviceId)
                    throw new BadRequestException('deviceId is required');
                await this.assertDeviceUsable(m, dto.deviceId, ownerId);
                s.activeDeviceId = dto.deviceId;
            }
            else
            {
                const trackCount = s.playlistId ? await m.count(PlaylistTrack, { where: { playlistId: s.playlistId } }) : 0;
                if (dto.action === PlayerAction.SEEK && dto.positionMs === undefined)
                    throw new BadRequestException('positionMs is required');
                Object.assign(s, reduceTransport(s, dto.action, trackCount, dto.positionMs));
            }

            s.revision += 1;
            s.updatedById = callerId;
            await m.save(PlayerSession, s);
            return this.view(m, s);
        });
    }

    private async assertPlaylistPlayable(m: EntityManager, playlistId: string, ownerId: string): Promise<void>
    {
        const p = await m.findOne(Playlist, { where: { id: playlistId } });
        const ok = p && (p.ownerId === ownerId
            || p.visibility === PlaylistVisibility.PUBLIC
            || (await m.exists(PlaylistCollaborator, { where: { playlistId, userId: ownerId } })));
        if (!ok)
            throw new NotFoundException('Playlist not found');
    }

    private async assertDeviceUsable(m: EntityManager, deviceId: string, ownerId: string): Promise<void>
    {
        const d = await m.findOne(Device, { where: { id: deviceId } });
        const ok = d && (d.ownerId === ownerId || (await m.exists(Delegation, { where: { ownerId, delegateId: d.ownerId } })));
        if (!ok)
            throw new NotFoundException('Device not found');
    }
}

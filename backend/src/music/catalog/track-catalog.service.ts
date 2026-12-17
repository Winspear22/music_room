import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { type Repository } from 'typeorm';
import { MusicTrackEntity } from '../entities/music-track.entity.js';
import { type MusicTrack } from '../music-provider.types.js';
import { MusicService } from '../music.service.js';

// Point d'entrée unique pour transformer un identifiant externe en piste du catalogue interne.
// Les métadonnées viennent TOUJOURS du serveur (fournisseur), jamais du client.
@Injectable()
export class TrackCatalogService
{
    constructor(
        private readonly music: MusicService,
        @InjectRepository(MusicTrackEntity) private readonly tracks: Repository<MusicTrackEntity>,
    ) {}

    static toEntityFields(track: MusicTrack, now: Date): Omit<MusicTrackEntity, 'id' | 'createdAt' | 'updatedAt'>
    {
        return {
            provider: track.provider,
            externalId: track.externalId,
            title: track.title,
            artistName: track.artist.name,
            artistExternalId: track.artist.externalId,
            albumTitle: track.album?.title ?? null,
            albumExternalId: track.album?.externalId ?? null,
            coverUrl: track.album?.coverUrl ?? null,
            durationSeconds: track.durationSeconds,
            externalUrl: track.externalUrl,
            explicit: track.explicit,
            lastSyncedAt: now,
        };
    }

    findById(id: string): Promise<MusicTrackEntity | null>
    {
        return this.tracks.findOne({ where: { id } });
    }

    // 1) valide l'identifiant 2) récupère les métadonnées faisant autorité 3) upsert idempotent
    // (ON CONFLICT (provider, externalId)) : deux ajouts concurrents de la même piste donnent une seule ligne.
    async resolveExternalTrack(externalId: string): Promise<MusicTrackEntity>
    {
        const track = await this.music.getTrackFresh(externalId);
        const fields = TrackCatalogService.toEntityFields(track, new Date());
        await this.tracks.upsert(fields, { conflictPaths: ['provider', 'externalId'], skipUpdateIfNoValuesChanged: true });
        const saved = await this.tracks.findOne({ where: { provider: fields.provider, externalId: fields.externalId } });
        if (!saved)
            throw new Error('Catalog upsert did not persist the track');
        return saved;
    }
}

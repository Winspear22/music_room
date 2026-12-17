import { BadRequestException, Inject, Injectable } from '@nestjs/common';
import { TrackCatalogService } from '../catalog/track-catalog.service.js';
import { MusicService } from '../music.service.js';
import {
    COLLABORATIVE_PLAYLIST_PORT,
    type CollaborativePlaylistPort,
    type PlaylistTrackAdded,
} from './collaborative-playlist.port.js';

export interface AddProviderTrackInput
{
    playlistId: string;
    userId: string;
    externalTrackId: string;
    expectedRevision: number;
    idempotencyKey: string;
}

// Cas d'usage "ajouter une piste Deezer à une playlist collaborative".
// Ordre imposé : permissions -> identifiant -> métadonnées serveur -> persistance/révision/événement/diffusion.
@Injectable()
export class AddProviderTrackService
{
    constructor(
        private readonly music: MusicService,
        private readonly catalog: TrackCatalogService,
        @Inject(COLLABORATIVE_PLAYLIST_PORT) private readonly playlists: CollaborativePlaylistPort,
    ) {}

    async execute(input: AddProviderTrackInput): Promise<PlaylistTrackAdded & { track: { id: string; title: string; artistName: string } }>
    {
        // 1. Permissions d'abord : un utilisateur non autorisé ne déclenche aucun appel Deezer
        await this.playlists.assertCanEdit(input.playlistId, input.userId);
        // 2. Identifiant externe
        if (!this.music.isValidExternalId(input.externalTrackId))
            throw new BadRequestException('Invalid track identifier');
        // 3. Métadonnées faisant autorité (serveur) + upsert idempotent au catalogue
        const track = await this.catalog.resolveExternalTrack(input.externalTrackId);
        // 4-7. Persistance, révision, événement de synchro et diffusion : délégués au module playlists
        const added = await this.playlists.appendCatalogTrack({
            playlistId: input.playlistId,
            actorUserId: input.userId,
            catalogTrackId: track.id,
            expectedRevision: input.expectedRevision,
            idempotencyKey: input.idempotencyKey,
        });
        return { ...added, track: { id: track.id, title: track.title, artistName: track.artistName } };
    }
}

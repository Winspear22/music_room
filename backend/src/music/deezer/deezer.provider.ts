import { Injectable } from '@nestjs/common';
import { MusicProviderError } from '../music-provider.errors.js';
import {
    type EntitySearchQuery,
    type MusicAlbum,
    type MusicAlbumDetails,
    type MusicArtist,
    type MusicProvider,
    type MusicTrack,
    type Page,
    type ProviderCapabilities,
    type TrackSearchQuery,
} from '../music-provider.types.js';
import { DEEZER_ID_PATTERN } from './deezer.constants.js';
import { DeezerHttpClient } from './deezer-http.client.js';
import { mapAlbum, mapAlbumDetails, mapArtist, mapPage, mapTrack } from './deezer.mapper.js';

const ACCOUNT_BLOCKER =
    'Deezer has suspended new application creation (developers.deezer.com/myapps: "We\'re not accepting new application creation at this time"); no App ID / Secret is available for OAuth.';

// Neutralise les guillemets pour la syntaxe de recherche avancée Deezer (artist:"..." track:"...")
function quoteForAdvancedSearch(value: string): string
{
    return `"${value.replace(/["\\]/g, ' ').replace(/\s+/g, ' ').trim()}"`;
}

export function buildTrackQuery(query: string, field: TrackSearchQuery['field']): string
{
    switch (field)
    {
        case 'title': return `track:${quoteForAdvancedSearch(query)}`;
        case 'artist': return `artist:${quoteForAdvancedSearch(query)}`;
        case 'album': return `album:${quoteForAdvancedSearch(query)}`;
        default: return query;
    }
}

// Implémentation Deezer du contrat MusicProvider (API catalogue publique, sans authentification)
@Injectable()
export class DeezerMusicProvider implements MusicProvider
{
    readonly id = 'deezer' as const;

    constructor(private readonly http: DeezerHttpClient) {}

    capabilities(): ProviderCapabilities
    {
        return {
            provider: 'deezer',
            catalogSearch: { available: true },
            trackMetadata: { available: true },
            previews: { available: true, reason: '30-second previews only; some tracks have none' },
            accountLinking: { available: false, reason: ACCOUNT_BLOCKER },
            playlistImport: { available: false, reason: ACCOUNT_BLOCKER },
            playlistExport: { available: false, reason: ACCOUNT_BLOCKER },
            fullPlayback: {
                available: false,
                reason: 'Deezer no longer supports its JavaScript SDK and its native SDKs are deprecated; the API serves no full-length audio.',
            },
        };
    }

    isValidExternalId(id: string): boolean
    {
        return DEEZER_ID_PATTERN.test(id);
    }

    private assertId(id: string): void
    {
        if (!this.isValidExternalId(id))
            throw new MusicProviderError('deezer', 'invalid_id', 'Invalid Deezer identifier');
    }

    async searchTracks(q: TrackSearchQuery): Promise<Page<MusicTrack>>
    {
        const body = await this.http.get('/search/track', {
            q: buildTrackQuery(q.query, q.field),
            index: q.index,
            limit: q.limit,
        });
        return mapPage(body, q, (item) => mapTrack(item));
    }

    async searchArtists(q: EntitySearchQuery): Promise<Page<MusicArtist>>
    {
        const body = await this.http.get('/search/artist', { q: q.query, index: q.index, limit: q.limit });
        return mapPage(body, q, mapArtist);
    }

    async searchAlbums(q: EntitySearchQuery): Promise<Page<MusicAlbum>>
    {
        const body = await this.http.get('/search/album', { q: q.query, index: q.index, limit: q.limit });
        return mapPage(body, q, mapAlbum);
    }

    async getTrack(id: string): Promise<MusicTrack>
    {
        this.assertId(id);
        return mapTrack(await this.http.get(`/track/${id}`));
    }

    async getArtist(id: string): Promise<MusicArtist>
    {
        this.assertId(id);
        return mapArtist(await this.http.get(`/artist/${id}`));
    }

    async getAlbum(id: string): Promise<MusicAlbumDetails>
    {
        this.assertId(id);
        return mapAlbumDetails(await this.http.get(`/album/${id}`));
    }
}

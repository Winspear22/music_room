import {
    BadGatewayException,
    BadRequestException,
    GatewayTimeoutException,
    HttpException,
    Inject,
    Injectable,
    NotFoundException,
    NotImplementedException,
    ServiceUnavailableException,
} from '@nestjs/common';
import { type ConfigType } from '@nestjs/config';
import musicConfig from '../config/music.config.js';
import { MusicCacheService } from './music-cache.service.js';
import { isMusicProviderError } from './music-provider.errors.js';
import {
    MUSIC_PROVIDER,
    type MusicAlbum,
    type MusicAlbumDetails,
    type MusicArtist,
    type MusicProvider,
    type MusicTrack,
    type Page,
    type ProviderCapabilities,
    type SearchField,
    type SearchType,
} from './music-provider.types.js';

export interface MusicSearchParams
{
    q: string;
    type: SearchType;
    field: SearchField;
    index: number;
    limit: number;
}

export type MusicSearchResult =
    | ({ type: 'track' } & Page<MusicTrack>)
    | ({ type: 'artist' } & Page<MusicArtist>)
    | ({ type: 'album' } & Page<MusicAlbum>);

// Marge avant expiration en dessous de laquelle une URL d'extrait en cache est jugée périmée
const PREVIEW_EXPIRY_MARGIN_MS = 60_000;

export function hasStalePreview(tracks: MusicTrack[], now = Date.now()): boolean
{
    return tracks.some((t) => t.previewExpiresAt !== null && Date.parse(t.previewExpiresAt) - PREVIEW_EXPIRY_MARGIN_MS <= now);
}

export interface TrackPreview
{
    provider: string;
    externalId: string;
    available: boolean;
    previewUrl: string | null;
    // Les extraits Deezer durent 30 s ; ce n'est PAS une lecture intégrale
    maxDurationSeconds: number | null;
    expiresAt: string | null;
    externalUrl: string | null;
}

// Traduit une erreur fournisseur en réponse HTTP stable pour le client
export function toHttpException(err: unknown): unknown
{
    if (!isMusicProviderError(err))
        return err;
    switch (err.kind)
    {
        case 'invalid_id':
        case 'bad_request':
            return new BadRequestException(err.kind === 'invalid_id' ? 'Invalid track identifier' : 'Invalid music search request');
        case 'not_found':
            return new NotFoundException('Music resource not found');
        case 'timeout':
            return new GatewayTimeoutException('Music provider timed out');
        case 'rate_limited':
            return new ServiceUnavailableException('Music provider is busy, please retry shortly');
        case 'invalid_response':
            return new BadGatewayException('Music provider returned an invalid response');
        case 'unsupported':
            return new NotImplementedException('This music provider capability is not available');
        default:
            return new ServiceUnavailableException('Music provider is temporarily unavailable');
    }
}

// Façade du domaine musique : cache + fournisseur + traduction d'erreurs
@Injectable()
export class MusicService
{
    constructor(
        @Inject(MUSIC_PROVIDER) private readonly provider: MusicProvider,
        private readonly cache: MusicCacheService,
        @Inject(musicConfig.KEY) private readonly config: ConfigType<typeof musicConfig>,
    ) {}

    get providerId(): string
    {
        return this.provider.id;
    }

    capabilities(): ProviderCapabilities
    {
        return this.provider.capabilities();
    }

    isValidExternalId(id: string): boolean
    {
        return this.provider.isValidExternalId(id);
    }

    private async run<T>(fn: () => Promise<T>): Promise<T>
    {
        try
        {
            return await fn();
        }
        catch (err)
        {
            const mapped = toHttpException(err);
            if (mapped instanceof HttpException)
                throw mapped;
            throw err;
        }
    }

    private assertId(id: string): void
    {
        if (!this.provider.isValidExternalId(id))
            throw new BadRequestException('Invalid track identifier');
    }

    async search(params: MusicSearchParams): Promise<MusicSearchResult>
    {
        const query = params.q.trim();
        const ttl = this.config.cache.searchTtlSeconds;
        const key = MusicCacheService.searchKey(this.provider.id, params.type, {
            q: query.toLowerCase(),
            field: params.type === 'track' ? params.field : 'any',
            index: params.index,
            limit: params.limit,
        });
        const page = { index: params.index, limit: params.limit };

        const isFresh = (r: MusicSearchResult) => r.type !== 'track' || !hasStalePreview(r.items);
        return this.run(() => this.cache.getOrLoad<MusicSearchResult>(key, ttl, async () =>
        {
            switch (params.type)
            {
                case 'artist':
                    return { type: 'artist', ...(await this.provider.searchArtists({ query, ...page })) };
                case 'album':
                    return { type: 'album', ...(await this.provider.searchAlbums({ query, ...page })) };
                default:
                    return { type: 'track', ...(await this.provider.searchTracks({ query, field: params.field, ...page })) };
            }
        }, isFresh));
    }

    async getTrack(id: string): Promise<MusicTrack>
    {
        this.assertId(id);
        const key = MusicCacheService.key(this.provider.id, 'track', id);
        return this.run(() => this.cache.getOrLoad(key, this.config.cache.metadataTtlSeconds, () => this.provider.getTrack(id),
            (track) => !hasStalePreview([track])));
    }

    // Lecture fraîche, sans cache : utilisée quand la donnée fait autorité (ajout en playlist)
    async getTrackFresh(id: string): Promise<MusicTrack>
    {
        this.assertId(id);
        return this.run(() => this.provider.getTrack(id));
    }

    async getArtist(id: string): Promise<MusicArtist>
    {
        this.assertId(id);
        const key = MusicCacheService.key(this.provider.id, 'artist', id);
        return this.run(() => this.cache.getOrLoad(key, this.config.cache.metadataTtlSeconds, () => this.provider.getArtist(id)));
    }

    async getAlbum(id: string): Promise<MusicAlbumDetails>
    {
        this.assertId(id);
        const key = MusicCacheService.key(this.provider.id, 'album', id);
        return this.run(() => this.cache.getOrLoad(key, this.config.cache.metadataTtlSeconds, () => this.provider.getAlbum(id),
            (album) => !hasStalePreview(album.tracks)));
    }

    // L'URL d'extrait est signée et expire : toujours relue chez le fournisseur, jamais servie depuis le cache.
    // Le backend ne relaie pas l'audio : le client lit l'extrait directement depuis le CDN Deezer.
    async getPreview(id: string): Promise<TrackPreview>
    {
        const track = await this.getTrackFresh(id);
        return {
            provider: track.provider,
            externalId: track.externalId,
            available: track.previewUrl !== null,
            previewUrl: track.previewUrl,
            maxDurationSeconds: track.previewUrl ? 30 : null,
            expiresAt: track.previewExpiresAt,
            externalUrl: track.externalUrl,
        };
    }
}

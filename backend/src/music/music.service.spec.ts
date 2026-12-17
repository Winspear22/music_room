import {
    BadGatewayException,
    BadRequestException,
    GatewayTimeoutException,
    NotFoundException,
    ServiceUnavailableException,
} from '@nestjs/common';
import { vi } from 'vitest';
import { type RedisService } from '../redis/redis.service.js';
import { mapTrack } from './deezer/deezer.mapper.js';
import { DeezerMusicProvider } from './deezer/deezer.provider.js';
import { MusicCacheService } from './music-cache.service.js';
import { MusicProviderError } from './music-provider.errors.js';
import { type MusicProvider } from './music-provider.types.js';
import { MusicService } from './music.service.js';
import { rawTrack, searchPage } from './__fixtures__/deezer.fixtures.js';

const config = {
    deezer: { timeoutMs: 50, maxRetries: 0, retryBaseDelayMs: 0, outboundLimit: 40, outboundWindowSeconds: 5 },
    cache: { searchTtlSeconds: 300, metadataTtlSeconds: 3600 },
};

function setup()
{
    const freshRawTrack = { ...rawTrack, preview: rawTrack.preview.replace('1797400000', String(Math.floor(Date.now() / 1000) + 3600)) };
    const store = new Map<string, { value: string; ttl?: number }>();
    const redis = {
        get: vi.fn(async (k: string) => store.get(k)?.value ?? null),
        set: vi.fn(async (k: string, value: string, ttl?: number) => { store.set(k, { value, ttl }); }),
    } as unknown as RedisService;
    const real = new DeezerMusicProvider({ get: vi.fn() } as never);
    const provider = {
        id: 'deezer',
        capabilities: () => real.capabilities(),
        isValidExternalId: (id: string) => real.isValidExternalId(id),
        searchTracks: vi.fn(async (q) => ({ ...searchPage([], 0), items: [mapTrack(freshRawTrack)], index: q.index, limit: q.limit, total: 1, hasNext: false, hasPrevious: false })),
        searchArtists: vi.fn(),
        searchAlbums: vi.fn(),
        getTrack: vi.fn(async () => mapTrack(freshRawTrack)),
        getArtist: vi.fn(),
        getAlbum: vi.fn(),
    } as unknown as MusicProvider & Record<string, ReturnType<typeof vi.fn>>;
    const service = new MusicService(provider, new MusicCacheService(redis), config);
    return { service, provider, redis, store };
}

describe('MusicService (cache + error mapping, mocked provider)', () =>
{
    it('caches search results with the configured TTL', async () =>
    {
        const { service, provider, store } = setup();
        const params = { q: 'Daft Punk', type: 'track' as const, field: 'artist' as const, index: 0, limit: 10 };
        const first = await service.search(params);
        const second = await service.search({ ...params, q: '  daft punk ' });
        expect(second).toEqual(first);
        expect(provider.searchTracks).toHaveBeenCalledTimes(1);
        const [[key, entry]] = [...store.entries()];
        expect(key.startsWith('music:v1:deezer:search:track:')).toBe(true);
        expect(key).not.toContain('daft'); // la requête utilisateur est hachée
        expect(entry.ttl).toBe(300);
    });

    it('uses distinct cache entries per page', async () =>
    {
        const { service, provider } = setup();
        await service.search({ q: 'x', type: 'track', field: 'any', index: 0, limit: 10 });
        await service.search({ q: 'x', type: 'track', field: 'any', index: 10, limit: 10 });
        expect(provider.searchTracks).toHaveBeenCalledTimes(2);
    });

    it('caches track metadata, but authoritative reads bypass the cache', async () =>
    {
        const { service, provider } = setup();
        await service.getTrack('3135556');
        await service.getTrack('3135556');
        expect(provider.getTrack).toHaveBeenCalledTimes(1);
        await service.getTrackFresh('3135556');
        expect(provider.getTrack).toHaveBeenCalledTimes(2);
    });

    it('does not cache when TTL is 0', async () =>
    {
        const { service, provider, redis } = setup();
        const svc = new MusicService(provider, new MusicCacheService(redis), { ...config, cache: { searchTtlSeconds: 0, metadataTtlSeconds: 0 } });
        await svc.getTrack('1');
        await svc.getTrack('1');
        expect(provider.getTrack).toHaveBeenCalledTimes(2);
        void service;
    });

    it('keeps working when Redis fails (cache is best effort)', async () =>
    {
        const { service, redis } = setup();
        vi.mocked(redis.get).mockRejectedValue(new Error('down'));
        vi.mocked(redis.set).mockRejectedValue(new Error('down'));
        await expect(service.getTrack('3135556')).resolves.toMatchObject({ externalId: '3135556' });
    });

    it('does not cache provider failures', async () =>
    {
        const { service, provider } = setup();
        vi.mocked(provider.getTrack).mockRejectedValueOnce(new MusicProviderError('deezer', 'unavailable', 'x', true));
        await expect(service.getTrack('5')).rejects.toBeInstanceOf(ServiceUnavailableException);
        await expect(service.getTrack('5')).resolves.toBeDefined();
    });

    it('rejects invalid identifiers with 400 before calling the provider', async () =>
    {
        const { service, provider } = setup();
        await expect(service.getTrack('abc')).rejects.toBeInstanceOf(BadRequestException);
        expect(provider.getTrack).not.toHaveBeenCalled();
    });

    it.each([
        ['not_found', NotFoundException],
        ['timeout', GatewayTimeoutException],
        ['rate_limited', ServiceUnavailableException],
        ['unavailable', ServiceUnavailableException],
        ['invalid_response', BadGatewayException],
        ['bad_request', BadRequestException],
    ] as const)('maps provider %s errors to HTTP', async (kind, Exc) =>
    {
        const { service, provider } = setup();
        vi.mocked(provider.getTrack).mockRejectedValueOnce(new MusicProviderError('deezer', kind, 'x'));
        await expect(service.getTrack('7')).rejects.toBeInstanceOf(Exc);
    });

    it('returns preview info, and handles tracks without a preview', async () =>
    {
        const { service, provider } = setup();
        expect(await service.getPreview('3135556')).toMatchObject({ available: true, maxDurationSeconds: 30 });
        vi.mocked(provider.getTrack).mockResolvedValueOnce(mapTrack({ ...rawTrack, preview: '' }));
        expect(await service.getPreview('3135556')).toMatchObject({ available: false, previewUrl: null, maxDurationSeconds: null });
    });

    it('refetches a cached track whose signed preview URL has expired', async () =>
    {
        const { service, provider } = setup();
        const expired = { ...mapTrack(rawTrack), previewExpiresAt: new Date(Date.now() - 1000).toISOString() };
        const fresh = { ...mapTrack(rawTrack), previewExpiresAt: new Date(Date.now() + 600_000).toISOString() };
        vi.mocked(provider.getTrack).mockResolvedValueOnce(expired).mockResolvedValueOnce(fresh).mockResolvedValueOnce(fresh);
        await service.getTrack('3135556');
        expect(await service.getTrack('3135556')).toEqual(fresh); // entrée périmée ignorée
        await service.getTrack('3135556');
        expect(provider.getTrack).toHaveBeenCalledTimes(2); // entrée fraîche servie depuis le cache
    });
});

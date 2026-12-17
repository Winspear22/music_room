// Test LIVE (réseau réel vers api.deezer.com). Désactivé par défaut : DEEZER_LIVE_TESTS=1 npm run test:e2e
import { vi } from 'vitest';
import { DeezerHttpClient } from '../src/music/deezer/deezer-http.client.js';
import { DeezerMusicProvider } from '../src/music/deezer/deezer.provider.js';
import { type RedisService } from '../src/redis/redis.service.js';

const live = process.env.DEEZER_LIVE_TESTS === '1';

describe.skipIf(!live)('Deezer live API', () =>
{
    const config = {
        deezer: { timeoutMs: 8000, maxRetries: 1, retryBaseDelayMs: 300, outboundLimit: 40, outboundWindowSeconds: 5 },
        cache: { searchTtlSeconds: 0, metadataTtlSeconds: 0 },
    };
    const redis = { incrWithExpiry: vi.fn().mockResolvedValue(1) } as unknown as RedisService;
    const provider = new DeezerMusicProvider(new DeezerHttpClient(config, redis, (u, i) => fetch(u, i)));

    it('searches by artist and fetches a track', async () =>
    {
        const page = await provider.searchTracks({ query: 'Daft Punk', field: 'artist', index: 0, limit: 5 });
        expect(page.items.length).toBeGreaterThan(0);
        const track = await provider.getTrack(page.items[0].externalId);
        expect(track.provider).toBe('deezer');
        expect(track.durationSeconds).toBeGreaterThan(0);
    });

    it('reports unknown tracks as not found', async () =>
    {
        await expect(provider.getTrack('999999999999')).rejects.toMatchObject({ kind: 'not_found' });
    });
});

// Test de contrat : réponses RÉELLES de api.deezer.com enregistrées le 2026-12-16 et rejouées hors ligne.
// Ce n'est pas un test live (voir test/deezer.live.e2e-spec.ts pour l'appel réseau réel, désactivé par défaut).
import { readFileSync } from 'node:fs';
import { vi } from 'vitest';
import { type RedisService } from '../../redis/redis.service.js';
import { jsonResponse } from '../__fixtures__/deezer.fixtures.js';
import { DeezerHttpClient } from './deezer-http.client.js';
import { DeezerMusicProvider } from './deezer.provider.js';

const snapshot = JSON.parse(readFileSync(new URL('../__fixtures__/deezer.live-snapshot.json', import.meta.url), 'utf8')) as Record<string, unknown>;

function providerReplaying(body: unknown)
{
    const config = {
        deezer: { timeoutMs: 1000, maxRetries: 0, retryBaseDelayMs: 0, outboundLimit: 40, outboundWindowSeconds: 5 },
        cache: { searchTtlSeconds: 0, metadataTtlSeconds: 0 },
    };
    const redis = { incrWithExpiry: vi.fn().mockResolvedValue(1) } as unknown as RedisService;
    const fetchFn = vi.fn(async () => jsonResponse(body));
    return new DeezerMusicProvider(new DeezerHttpClient(config, redis, fetchFn));
}

describe('Deezer contract (recorded live responses)', () =>
{
    it('normalizes a recorded track search with pagination', async () =>
    {
        const page = await providerReplaying(snapshot.searchTrack).searchTracks({ query: 'one more time', field: 'title', index: 0, limit: 1 });
        expect(page).toMatchObject({ total: 8, hasNext: true, hasPrevious: false });
        expect(page.items[0]).toMatchObject({
            externalId: '3135553',
            title: 'One More Time',
            artist: { externalId: '27', name: 'Daft Punk' },
            album: { externalId: '302127', title: 'Discovery' },
            durationSeconds: 320,
            externalUrl: 'https://www.deezer.com/track/3135553',
            playable: true,
        });
        expect(page.items[0].previewUrl).toMatch(/^https:\/\/cdnt-preview\.dzcdn\.net\//);
        expect(page.items[0].album?.coverUrl).toMatch(/^https:\/\/cdn-images\.dzcdn\.net\//);
    });

    it('normalizes recorded track, album and artist lookups', async () =>
    {
        expect(await providerReplaying(snapshot.track).getTrack('3135556')).toMatchObject({ title: 'Harder, Better, Faster, Stronger', durationSeconds: 226 });
        const album = await providerReplaying(snapshot.album).getAlbum('302127');
        expect(album).toMatchObject({ title: 'Discovery', trackCount: 14, releaseDate: '2001-03-07', artist: { name: 'Daft Punk' } });
        expect(album.tracks[0].title).toBe('One More Time');
        expect(await providerReplaying(snapshot.artist).getArtist('27')).toMatchObject({ name: 'Daft Punk', albumCount: 39 });
        expect((await providerReplaying(snapshot.searchArtist).searchArtists({ query: 'daft punk', index: 0, limit: 1 })).total).toBe(46);
        expect((await providerReplaying(snapshot.searchAlbum).searchAlbums({ query: 'discovery', index: 0, limit: 1 })).items[0].title).toBe('Discovery');
    });

    it('maps recorded Deezer error payloads', async () =>
    {
        await expect(providerReplaying(snapshot.errNotFound).getTrack('999999999999')).rejects.toMatchObject({ kind: 'not_found' });
        await expect(providerReplaying(snapshot.errEmptyQuery).searchTracks({ query: 'x', field: 'any', index: 0, limit: 1 })).rejects.toMatchObject({ kind: 'bad_request' });
    });
});

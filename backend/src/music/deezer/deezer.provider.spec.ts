import { vi } from 'vitest';
import { MusicProviderError } from '../music-provider.errors.js';
import { rawAlbum, rawArtist, rawTrack, searchPage } from '../__fixtures__/deezer.fixtures.js';
import { type DeezerHttpClient } from './deezer-http.client.js';
import { buildTrackQuery, DeezerMusicProvider } from './deezer.provider.js';

describe('DeezerMusicProvider (mocked provider)', () =>
{
    const get = vi.fn();
    const provider = new DeezerMusicProvider({ get } as unknown as DeezerHttpClient);

    beforeEach(() => vi.clearAllMocks());

    it('builds advanced queries per search field and neutralizes quotes', () =>
    {
        expect(buildTrackQuery('one more time', 'any')).toBe('one more time');
        expect(buildTrackQuery('One More Time', 'title')).toBe('track:"One More Time"');
        expect(buildTrackQuery('Daft Punk', 'artist')).toBe('artist:"Daft Punk"');
        expect(buildTrackQuery('Discovery', 'album')).toBe('album:"Discovery"');
        expect(buildTrackQuery('a" artist:"b', 'title')).toBe('track:"a artist: b"');
    });

    it('searches tracks with pagination parameters', async () =>
    {
        get.mockResolvedValueOnce(searchPage([rawTrack], 50));
        const page = await provider.searchTracks({ query: 'Daft Punk', field: 'artist', index: 10, limit: 5 });
        expect(get).toHaveBeenCalledWith('/search/track', { q: 'artist:"Daft Punk"', index: 10, limit: 5 });
        expect(page).toMatchObject({ index: 10, limit: 5, total: 50, hasNext: true });
        expect(page.items[0].externalId).toBe('3135556');
    });

    it('searches artists and albums', async () =>
    {
        get.mockResolvedValueOnce(searchPage([rawArtist], 1, false));
        expect((await provider.searchArtists({ query: 'daft', index: 0, limit: 10 })).items[0].name).toBe('Daft Punk');
        get.mockResolvedValueOnce(searchPage([rawAlbum], 1, false));
        expect((await provider.searchAlbums({ query: 'discovery', index: 0, limit: 10 })).items[0].title).toBe('Discovery');
    });

    it('retrieves track, artist and album metadata', async () =>
    {
        get.mockResolvedValueOnce(rawTrack);
        expect(await provider.getTrack('3135556')).toMatchObject({ title: 'Harder, Better, Faster, Stronger', durationSeconds: 224 });
        expect(get).toHaveBeenLastCalledWith('/track/3135556');
        get.mockResolvedValueOnce(rawArtist);
        expect((await provider.getArtist('27')).name).toBe('Daft Punk');
        get.mockResolvedValueOnce(rawAlbum);
        expect((await provider.getAlbum('302127')).tracks).toHaveLength(1);
    });

    it('rejects invalid identifiers without any outbound call', async () =>
    {
        for (const id of ['0', '-1', 'abc', '1.5', '../user/me', '', '1'.repeat(25)])
            await expect(provider.getTrack(id)).rejects.toMatchObject({ kind: 'invalid_id' });
        await expect(provider.getAlbum('x')).rejects.toBeInstanceOf(MusicProviderError);
        expect(get).not.toHaveBeenCalled();
    });

    it('reports account features as unavailable instead of faking them', () =>
    {
        const caps = provider.capabilities();
        expect(caps.catalogSearch.available).toBe(true);
        expect(caps.accountLinking.available).toBe(false);
        expect(caps.playlistExport.available).toBe(false);
        expect(caps.fullPlayback.available).toBe(false);
    });
});

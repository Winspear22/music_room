import { MusicProviderError } from '../music-provider.errors.js';
import { rawAlbum, rawArtist, rawTrack, searchPage } from '../__fixtures__/deezer.fixtures.js';
import { mapAlbumDetails, mapArtist, mapPage, mapTrack, previewExpiry, safeDeezerUrl } from './deezer.mapper.js';

describe('Deezer mapper (normalisation, mocked data)', () =>
{
    it('normalizes a track into the internal model', () =>
    {
        expect(mapTrack(rawTrack)).toEqual({
            provider: 'deezer',
            externalId: '3135556',
            title: 'Harder, Better, Faster, Stronger',
            artist: { externalId: '27', name: 'Daft Punk' },
            album: {
                externalId: '302127',
                title: 'Discovery',
                coverUrl: rawTrack.album.cover_big,
            },
            durationSeconds: 224,
            previewUrl: rawTrack.preview,
            previewExpiresAt: new Date(1797400000 * 1000).toISOString(),
            externalUrl: 'https://www.deezer.com/track/3135556',
            playable: true,
            explicit: false,
        });
    });

    it('handles tracks without preview gracefully', () =>
    {
        const t = mapTrack({ ...rawTrack, preview: '' });
        expect(t.previewUrl).toBeNull();
    });

    it('drops URLs that are not https Deezer hosts (no attacker-controlled links)', () =>
    {
        expect(safeDeezerUrl('http://www.deezer.com/track/1')).toBeNull();
        expect(safeDeezerUrl('https://evil.example.com/x.mp3')).toBeNull();
        expect(safeDeezerUrl('https://deezer.com.evil.io/x')).toBeNull();
        expect(safeDeezerUrl('https://user:pw@www.deezer.com/')).toBeNull();
        expect(safeDeezerUrl('javascript:alert(1)')).toBeNull();
        expect(safeDeezerUrl('https://cdnt-preview.dzcdn.net/a.mp3')).toBe('https://cdnt-preview.dzcdn.net/a.mp3');
        const t = mapTrack({ ...rawTrack, link: 'https://evil.example.com', preview: 'https://evil.example.com/a.mp3' });
        expect(t.externalUrl).toBeNull();
        expect(t.previewUrl).toBeNull();
    });

    it('rejects malformed provider responses', () =>
    {
        expect(() => mapTrack({ ...rawTrack, id: 'abc' })).toThrow(MusicProviderError);
        expect(() => mapTrack({ ...rawTrack, title: 42 })).toThrow(MusicProviderError);
        expect(() => mapTrack({ ...rawTrack, duration: -1 })).toThrow(MusicProviderError);
        expect(() => mapTrack({ ...rawTrack, artist: null })).toThrow(MusicProviderError);
        expect(() => mapTrack({ ...rawTrack, type: 'album' })).toThrow(MusicProviderError);
        expect(() => mapTrack('nope')).toThrow(MusicProviderError);
    });

    it('bounds very long text fields', () =>
    {
        expect(mapTrack({ ...rawTrack, title: 'a'.repeat(5000) }).title).toHaveLength(300);
    });

    it('normalizes artists and albums (album tracks inherit the album ref)', () =>
    {
        expect(mapArtist(rawArtist)).toMatchObject({ externalId: '27', name: 'Daft Punk', albumCount: 36, fanCount: 4000000 });
        const album = mapAlbumDetails(rawAlbum);
        expect(album).toMatchObject({ externalId: '302127', releaseDate: '2001-03-07', trackCount: 14, artist: { name: 'Daft Punk' } });
        expect(album.tracks[0].album).toEqual({ externalId: '302127', title: 'Discovery', coverUrl: rawAlbum.cover_big });
    });

    it('maps pagination metadata', () =>
    {
        const page = mapPage(searchPage([rawTrack, rawTrack], 120), { index: 25, limit: 2 }, (i) => mapTrack(i));
        expect(page).toMatchObject({ index: 25, limit: 2, total: 120, hasNext: true, hasPrevious: true });
        expect(page.items).toHaveLength(2);

        const last = mapPage(searchPage([rawTrack], 1, false), { index: 0, limit: 25 }, (i) => mapTrack(i));
        expect(last).toMatchObject({ total: 1, hasNext: false, hasPrevious: false });
    });

    it('rejects a page without a data array', () =>
    {
        expect(() => mapPage({ total: 3 }, { index: 0, limit: 10 }, (i) => i)).toThrow(MusicProviderError);
    });

    it('extracts the signed preview expiry', () =>
    {
        expect(previewExpiry('https://cdnt-preview.dzcdn.net/a.mp3?hdnea=exp=1797397812~acl=x')).toBe('2026-12-16T05:10:12.000Z');
        expect(previewExpiry('https://cdnt-preview.dzcdn.net/a.mp3')).toBeNull();
        expect(previewExpiry(null)).toBeNull();
    });
});

import { afterEach, describe, expect, it, vi } from 'vitest';
import * as pl from '../src/api/playlists';
import { mockFetch } from './helpers';

const a: pl.Api = { apiUrl: 'http://api.test/api/v1', tokens: { accessToken: 'tok', refreshToken: 'r' }, onTokensRefreshed: async () => {} };
afterEach(() => vi.unstubAllGlobals());

const track: pl.MusicTrack = { provider: 'deezer', externalId: '42', title: 'T', artist: null, durationSec: null, cover: null, previewUrl: null };

describe('playlists api client', () =>
{
    it('creates a playlist', async () =>
    {
        const calls = mockFetch({ status: 201, body: { id: 'p' } });
        await pl.createPlaylist(a, 'Road', 'PRIVATE');
        expect(calls[0]).toMatchObject({ url: 'http://api.test/api/v1/playlists', method: 'POST', body: { name: 'Road', visibility: 'PRIVATE' } });
    });

    it('adds a track without sending null optional fields (server forbids unknown/invalid ones)', async () =>
    {
        const calls = mockFetch({ status: 201, body: {} });
        await pl.addTrack(a, 'p1', track);
        expect(calls[0].body).toEqual({ provider: 'deezer', externalId: '42', title: 'T' });
        await pl.addTrack(a, 'p1', { ...track, artist: 'Daft Punk', durationSec: 200 });
        expect(calls[1].body).toEqual({ provider: 'deezer', externalId: '42', title: 'T', artist: 'Daft Punk', durationSec: 200 });
    });

    it('moves, removes and changes visibility with the right verbs', async () =>
    {
        const calls = mockFetch({ status: 204 });
        await pl.moveTrack(a, 'p', 't', 3);
        await pl.removeTrack(a, 'p', 't');
        await pl.updatePlaylist(a, 'p', { visibility: 'PUBLIC' });
        expect(calls.map((c) => `${c.method} ${c.url.replace(a.apiUrl, '')}`)).toEqual([
            'PATCH /playlists/p/tracks/t', 'DELETE /playlists/p/tracks/t', 'PATCH /playlists/p',
        ]);
        expect(calls[0].body).toEqual({ position: 3 });
    });

    it('manages collaborators with PUT / DELETE', async () =>
    {
        const calls = mockFetch({ status: 200, body: {} });
        await pl.setCollaborator(a, 'p', 'u', 'EDITOR');
        await pl.removeCollaborator(a, 'p', 'u');
        expect(calls[0]).toMatchObject({ method: 'PUT', body: { userId: 'u', role: 'EDITOR' } });
        expect(calls[1].method).toBe('DELETE');
    });

    it('url-encodes the Deezer search', async () =>
    {
        const calls = mockFetch({ body: [] });
        await pl.searchMusic(a, '  daft punk & co ');
        expect(calls[0].url).toBe('http://api.test/api/v1/music/search?q=daft%20punk%20%26%20co');
    });
});

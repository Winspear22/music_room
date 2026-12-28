import { afterEach, describe, expect, it, vi } from 'vitest';
import * as dl from '../src/api/delegation';
import type { Api } from '../src/api/playlists';
import { mockFetch } from './helpers';

const a: Api = { apiUrl: 'http://api.test/api/v1', tokens: { accessToken: 'tok', refreshToken: 'r' }, onTokensRefreshed: async () => {} };
afterEach(() => vi.unstubAllGlobals());

describe('delegation api client', () =>
{
    it('registers and unlinks devices', async () =>
    {
        const calls = mockFetch({ status: 201, body: {} }, { status: 204 });
        await dl.registerDevice(a, 'Phone', 'android');
        await dl.removeDevice(a, 'd1');
        expect(calls[0]).toMatchObject({ method: 'POST', body: { name: 'Phone', platform: 'android' } });
        expect(calls[1]).toMatchObject({ method: 'DELETE', url: 'http://api.test/api/v1/devices/d1' });
    });

    it('grants (PUT) and revokes (DELETE owner/delegate) a delegation', async () =>
    {
        const calls = mockFetch({ status: 200, body: {} }, { status: 204 });
        await dl.grantDelegation(a, 'friend');
        await dl.revokeDelegation(a, 'me', 'friend');
        expect(calls[0]).toMatchObject({ method: 'PUT', url: 'http://api.test/api/v1/delegations/friend' });
        expect(calls[1]).toMatchObject({ method: 'DELETE', url: 'http://api.test/api/v1/delegations/me/friend' });
    });

    it('posts player commands as the server expects', async () =>
    {
        const calls = mockFetch({ body: {} });
        await dl.sendCommand(a, 'owner', { action: 'PLAY' });
        await dl.sendCommand(a, 'owner', { action: 'SET_DEVICE', deviceId: 'd' });
        await dl.sendCommand(a, 'owner', { action: 'LOAD', playlistId: 'p' });
        expect(calls.map((c) => c.body)).toEqual([
            { action: 'PLAY' }, { action: 'SET_DEVICE', deviceId: 'd' }, { action: 'LOAD', playlistId: 'p' },
        ]);
        expect(calls[0]).toMatchObject({ method: 'POST', url: 'http://api.test/api/v1/players/owner/commands' });
    });

    it('reads a player state', async () =>
    {
        const calls = mockFetch({ body: { revision: 3 } });
        const st = await dl.getPlayer(a, 'owner');
        expect(st.revision).toBe(3);
        expect(calls[0].url).toBe('http://api.test/api/v1/players/owner');
    });
});

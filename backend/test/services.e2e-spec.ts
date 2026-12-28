// E2E des services Playlist Editor + Music Control Delegation.
// Nécessite PostgreSQL + Redis migrés (make up && make db-migrate), puis : npm run test:e2e
// E2E_OFFLINE=1 saute les tests qui appellent l'API publique Deezer.
import { type INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module.js';

interface U { tok: string; id: string }
type Res = { status: number; body: any };

describe('Playlists, Deezer and Delegation (e2e)', () =>
{
    let app: INestApplication;
    let ds: DataSource;
    const sfx = Date.now().toString(36);

    const call = async (tok: string | null, method: 'get' | 'post' | 'put' | 'patch' | 'delete', path: string, body?: object): Promise<Res> =>
    {
        let r = request(app.getHttpServer())[method](`/api/v1${path}`);
        if (tok)
            r = r.set('Authorization', `Bearer ${tok}`);
        const res = await (body ? r.send(body) : r);
        return { status: res.status, body: res.body };
    };

    async function mkUser(name: string): Promise<U>
    {
        const email = `${name}${sfx}@test.local`;
        const password = 'SuperSecure#2026';
        const reg = await call(null, 'post', '/auth/register', { email, username: `${name}_${sfx}`, password });
        expect(reg.status).toBeLessThan(300);
        await ds.query('UPDATE users SET "isEmailVerified" = true WHERE email = $1', [email]);
        const login = await call(null, 'post', '/auth/login', { email, password });
        expect(login.status).toBeLessThan(300);
        const tok = login.body.accessToken as string;
        return { tok, id: (await call(tok, 'get', '/users/me')).body.id as string };
    }

    const track = (n: number) => ({ provider: 'deezer', externalId: String(1000 + n), title: `Song ${n}`, artist: 'X', durationSec: 100 });
    const contiguous = (t: Array<{ position: number }>) => t.every((x, i) => x.position === i);

    let alice: U, bob: U, carol: U, dan: U;

    beforeAll(async () =>
    {
        const mod = await Test.createTestingModule({ imports: [AppModule] }).compile();
        app = mod.createNestApplication();
        app.setGlobalPrefix('api/v1');
        app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
        await app.init();
        ds = app.get(DataSource);
        [alice, bob, carol, dan] = [await mkUser('alice'), await mkUser('bob'), await mkUser('carol'), await mkUser('dan')];
    }, 60_000);

    afterAll(async () => { await app?.close(); });

    describe('Playlist Editor', () =>
    {
        let pid: string;

        it('creates a private playlist; strangers get 404', async () =>
        {
            const pl = await call(alice.tok, 'post', '/playlists', { name: 'Road trip' });
            expect(pl.status).toBe(201);
            expect(pl.body.visibility).toBe('PRIVATE');
            pid = pl.body.id;
            expect((await call(bob.tok, 'get', `/playlists/${pid}`)).status).toBe(404);
            expect((await call(bob.tok, 'get', '/playlists')).body.some((p: { id: string }) => p.id === pid)).toBe(false);
        });

        it('public visibility lets anyone read but not edit', async () =>
        {
            expect((await call(alice.tok, 'post', `/playlists/${pid}/tracks`, track(0))).status).toBe(201);
            expect((await call(alice.tok, 'patch', `/playlists/${pid}`, { visibility: 'PUBLIC' })).body.visibility).toBe('PUBLIC');
            expect((await call(bob.tok, 'get', `/playlists/${pid}`)).status).toBe(200);
            expect((await call(bob.tok, 'post', `/playlists/${pid}/tracks`, track(99))).status).toBe(403);
            expect((await call(bob.tok, 'patch', `/playlists/${pid}`, { visibility: 'PRIVATE' })).status).toBe(403);
        });

        it('enforces editor / viewer rights', async () =>
        {
            expect((await call(alice.tok, 'put', `/playlists/${pid}/collaborators`, { userId: bob.id, role: 'EDITOR' })).status).toBe(200);
            expect((await call(alice.tok, 'put', `/playlists/${pid}/collaborators`, { userId: carol.id, role: 'VIEWER' })).status).toBe(200);
            expect((await call(carol.tok, 'post', `/playlists/${pid}/tracks`, track(98))).status).toBe(403);
            expect((await call(bob.tok, 'post', `/playlists/${pid}/tracks`, track(1))).status).toBe(201);
        });

        it('validates input and requires auth', async () =>
        {
            expect((await call(alice.tok, 'post', '/playlists', { name: 'x', hack: 1 })).status).toBe(400);
            expect((await call(null, 'get', '/playlists')).status).toBe(401);
        });

        it('keeps positions contiguous under concurrent adds', async () =>
        {
            const before = (await call(alice.tok, 'get', `/playlists/${pid}`)).body;
            const adds = Array.from({ length: 15 }, (_, i) => [
                call(alice.tok, 'post', `/playlists/${pid}/tracks`, track(100 + i)),
                call(bob.tok, 'post', `/playlists/${pid}/tracks`, track(200 + i)),
            ]).flat();
            expect((await Promise.all(adds)).every((r) => r.status === 201)).toBe(true);
            const after = (await call(alice.tok, 'get', `/playlists/${pid}`)).body;
            expect(after.tracks).toHaveLength(before.tracks.length + 30);
            expect(contiguous(after.tracks)).toBe(true);
            expect(after.version).toBe(before.version + 30);
        });

        it('keeps positions contiguous under concurrent moves and removals', async () =>
        {
            const cur = (await call(alice.tok, 'get', `/playlists/${pid}`)).body;
            const ids: string[] = cur.tracks.map((t: { id: string }) => t.id);
            const ops: Array<Promise<Res>> = [];
            for (let i = 0; i < 10; i++)
            {
                ops.push(call(alice.tok, 'patch', `/playlists/${pid}/tracks/${ids[i]}`, { position: 20 - i }));
                ops.push(call(bob.tok, 'patch', `/playlists/${pid}/tracks/${ids[ids.length - 1 - i]}`, { position: i }));
            }
            for (let i = 0; i < 4; i++)
                ops.push(call(bob.tok, 'delete', `/playlists/${pid}/tracks/${ids[15 + i]}`));
            expect((await Promise.all(ops)).every((r) => r.status < 500)).toBe(true);
            const after = (await call(alice.tok, 'get', `/playlists/${pid}`)).body;
            expect(after.tracks).toHaveLength(cur.tracks.length - 4);
            expect(contiguous(after.tracks)).toBe(true);
        });

        it('shows collaborators to the owner only, and revokes access', async () =>
        {
            expect((await call(alice.tok, 'get', `/playlists/${pid}`)).body.collaborators).toHaveLength(2);
            expect((await call(bob.tok, 'get', `/playlists/${pid}`)).body.collaborators).toHaveLength(0);
            await call(alice.tok, 'patch', `/playlists/${pid}`, { visibility: 'PRIVATE' });
            expect((await call(dan.tok, 'get', `/playlists/${pid}`)).status).toBe(404);
            expect((await call(alice.tok, 'delete', `/playlists/${pid}/collaborators/${bob.id}`)).status).toBe(204);
            expect((await call(bob.tok, 'get', `/playlists/${pid}`)).status).toBe(404);
        });
    });

    describe.skipIf(!!process.env.E2E_OFFLINE)('Deezer proxy', () =>
    {
        it('searches and returns a preview url', async () =>
        {
            const se = await call(alice.tok, 'get', '/music/search?q=daft%20punk');
            expect(se.status).toBe(200);
            expect(se.body[0].provider).toBe('deezer');
            const tr = await call(alice.tok, 'get', `/music/deezer/${se.body[0].externalId}`);
            expect(tr.body.previewUrl).toMatch(/^https?:/);
        });

        it('rejects an empty query', async () =>
        {
            expect((await call(alice.tok, 'get', '/music/search')).status).toBe(400);
        });
    });

    describe('Control Delegation', () =>
    {
        let devA: string, devB: string, partyId: string;

        it('only delegates to friends', async () =>
        {
            expect((await call(alice.tok, 'put', `/delegations/${bob.id}`)).status).toBe(403);
            await call(alice.tok, 'post', `/friends/requests/${bob.id}`);
            const inc = await call(bob.tok, 'get', '/friends/requests/incoming');
            await call(bob.tok, 'patch', `/friends/requests/${inc.body[0].id}/accept`);
        });

        it('links devices and guards the player', async () =>
        {
            devA = (await call(alice.tok, 'post', '/devices', { name: 'Alice phone', platform: 'android' })).body.id;
            devB = (await call(bob.tok, 'post', '/devices', { name: 'Bob speaker', platform: 'ios' })).body.id;
            expect((await call(alice.tok, 'get', '/devices')).body).toHaveLength(1);
            expect((await call(carol.tok, 'post', `/players/${alice.id}/commands`, { action: 'PLAY' })).status).toBe(403);
            expect((await call(bob.tok, 'get', `/players/${alice.id}`)).status).toBe(403);
        });

        it('lets a delegate load, route sound to their device and play', async () =>
        {
            expect((await call(alice.tok, 'put', `/delegations/${bob.id}`)).status).toBe(200);
            expect((await call(bob.tok, 'get', '/delegations')).body.received.some((r: { userId: string }) => r.userId === alice.id)).toBe(true);
            partyId = (await call(alice.tok, 'post', '/playlists', { name: 'Party' })).body.id;
            for (let i = 0; i < 3; i++)
                await call(alice.tok, 'post', `/playlists/${partyId}/tracks`, track(300 + i));
            expect((await call(bob.tok, 'post', `/players/${alice.id}/commands`, { action: 'PLAY' })).status).toBe(400);
            expect((await call(bob.tok, 'post', `/players/${alice.id}/commands`, { action: 'LOAD', playlistId: partyId })).body.trackCount).toBe(3);
            const sd = await call(bob.tok, 'post', `/players/${alice.id}/commands`, { action: 'SET_DEVICE', deviceId: devB });
            expect(sd.body.activeDeviceId).toBe(devB);
            expect(sd.body.devices).toHaveLength(2);
            const carolDev = (await call(carol.tok, 'post', '/devices', { name: 'c', platform: 'x' })).body.id;
            expect((await call(bob.tok, 'post', `/players/${alice.id}/commands`, { action: 'SET_DEVICE', deviceId: carolDev })).status).toBe(404);
            const play = await call(bob.tok, 'post', `/players/${alice.id}/commands`, { action: 'PLAY' });
            expect(play.body.status).toBe('PLAYING');
            expect(play.body.currentTrack.title).toBe('Song 300');
        });

        it('serializes concurrent commands from owner and delegate', async () =>
        {
            const r0 = (await call(alice.tok, 'get', `/players/${alice.id}`)).body.revision;
            const res = await Promise.all(Array.from({ length: 20 }, (_, i) =>
                call(i % 2 ? alice.tok : bob.tok, 'post', `/players/${alice.id}/commands`, { action: 'NEXT' })));
            expect(res.every((r) => r.status === 200)).toBe(true);
            const st = (await call(alice.tok, 'get', `/players/${alice.id}`)).body;
            expect(st.revision).toBe(r0 + 20);
            expect(st.trackIndex).toBe(2);
        });

        it('validates commands', async () =>
        {
            expect((await call(alice.tok, 'post', `/players/${alice.id}/commands`, { action: 'SEEK' })).status).toBe(400);
            expect((await call(alice.tok, 'post', `/players/${alice.id}/commands`, { action: 'EXPLODE' })).status).toBe(400);
        });

        it('revoking removes control and unplugs the delegate device', async () =>
        {
            expect((await call(alice.tok, 'delete', `/delegations/${alice.id}/${bob.id}`)).status).toBe(204);
            expect((await call(bob.tok, 'post', `/players/${alice.id}/commands`, { action: 'PLAY' })).status).toBe(403);
            expect((await call(alice.tok, 'get', `/players/${alice.id}`)).body.activeDeviceId).toBeNull();
            expect((await call(alice.tok, 'delete', `/devices/${devA}`)).status).toBe(204);
        });
    });
});

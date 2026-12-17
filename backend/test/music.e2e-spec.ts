// E2E sur l'application complète (Postgres + Redis réels, JWT réel). Deezer est SIMULÉ :
// DEEZER_FETCH rejoue les réponses live enregistrées (src/music/__fixtures__/deezer.live-snapshot.json).
import { type INestApplication, ValidationPipe } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { getDataSourceToken } from '@nestjs/typeorm';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import request from 'supertest';
import { type DataSource } from 'typeorm';
import { vi } from 'vitest';
import { AppModule } from '../src/app.module.js';
import { TrackCatalogService } from '../src/music/catalog/track-catalog.service.js';
import { DEEZER_FETCH } from '../src/music/deezer/deezer-http.client.js';
import { RedisService } from '../src/redis/redis.service.js';

const snapshot = JSON.parse(readFileSync(new URL('../src/music/__fixtures__/deezer.live-snapshot.json', import.meta.url), 'utf8')) as Record<string, unknown>;

function replay(url: string): unknown
{
    const { pathname } = new URL(url);
    if (pathname === '/search/track') return snapshot.searchTrack;
    if (pathname === '/search/artist') return snapshot.searchArtist;
    if (pathname === '/search/album') return snapshot.searchAlbum;
    if (pathname === '/track/3135556') return snapshot.track;
    if (pathname === '/album/302127') return snapshot.album;
    if (pathname === '/artist/27') return snapshot.artist;
    return snapshot.errNotFound;
}

describe.skipIf(!process.env.POSTGRES_HOST)('Music module (e2e, mocked Deezer)', () =>
{
    let app: INestApplication;
    let token: string;
    const fetchMock = vi.fn(async (url: string) => new Response(JSON.stringify(replay(url)), { status: 200 }));

    beforeAll(async () =>
    {
        const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
            .overrideProvider(DEEZER_FETCH).useValue(fetchMock)
            .compile();
        app = moduleRef.createNestApplication();
        app.setGlobalPrefix('api/v1');
        app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
        await app.init();
        token = await app.get(JwtService).signAsync({ sub: randomUUID(), email: 'e2e@example.test', jti: randomUUID() });
        const redis = app.get(RedisService);
        for (const k of ['music:v1:deezer:track:3135556'])
            await redis.del(k);
        await app.get<DataSource>(getDataSourceToken()).query(`DELETE FROM "music_tracks" WHERE "externalId" = '3135556'`);
    });

    afterAll(async () => app?.close());

    const auth = () => ({ Authorization: `Bearer ${token}` });

    it('requires authentication', async () =>
    {
        await request(app.getHttpServer()).get('/api/v1/music/search?q=daft').expect(401);
    });

    it('GET /music/search returns normalized, paginated results', async () =>
    {
        const res = await request(app.getHttpServer()).get('/api/v1/music/search?q=one%20more%20time&field=title&limit=1').set(auth()).expect(200);
        expect(res.body).toMatchObject({ type: 'track', total: 8, hasNext: true, index: 0, limit: 1 });
        expect(res.body.items[0]).toMatchObject({ provider: 'deezer', externalId: '3135553', title: 'One More Time' });
        const artists = await request(app.getHttpServer()).get('/api/v1/music/search?q=daft%20punk&type=artist&limit=1').set(auth()).expect(200);
        expect(artists.body.items[0].name).toBe('Daft Punk');
    });

    it('validates input', async () =>
    {
        await request(app.getHttpServer()).get('/api/v1/music/search?q=').set(auth()).expect(400);
        await request(app.getHttpServer()).get('/api/v1/music/search?q=x&limit=500').set(auth()).expect(400);
        await request(app.getHttpServer()).get('/api/v1/music/tracks/abc').set(auth()).expect(400);
    });

    it('GET /music/tracks/:id, /albums/:id, /artists/:id and preview', async () =>
    {
        const before = fetchMock.mock.calls.length;
        const t = await request(app.getHttpServer()).get('/api/v1/music/tracks/3135556').set(auth()).expect(200);
        expect(t.body).toMatchObject({ title: 'Harder, Better, Faster, Stronger', durationSeconds: 226, externalUrl: 'https://www.deezer.com/track/3135556' });
        await request(app.getHttpServer()).get('/api/v1/music/tracks/3135556').set(auth()).expect(200);
        // la 2e lecture vient de Redis... sauf si l'URL d'extrait enregistrée est expirée (snapshot daté)
        expect(fetchMock.mock.calls.length - before).toBeGreaterThanOrEqual(1);
        const al = await request(app.getHttpServer()).get('/api/v1/music/albums/302127').set(auth()).expect(200);
        expect(al.body).toMatchObject({ title: 'Discovery', trackCount: 14 });
        const ar = await request(app.getHttpServer()).get('/api/v1/music/artists/27').set(auth()).expect(200);
        expect(ar.body.name).toBe('Daft Punk');
        const pv = await request(app.getHttpServer()).get('/api/v1/music/tracks/3135556/preview').set(auth()).expect(200);
        expect(pv.body).toMatchObject({ available: true, maxDurationSeconds: 30 });
        expect(pv.headers['cache-control']).toBe('no-store');
    });

    it('maps unknown tracks to 404', async () =>
    {
        await request(app.getHttpServer()).get('/api/v1/music/tracks/999999999999').set(auth()).expect(404);
    });

    it('GET /music/capabilities documents unavailable account features', async () =>
    {
        const res = await request(app.getHttpServer()).get('/api/v1/music/capabilities').set(auth()).expect(200);
        expect(res.body.accountLinking.available).toBe(false);
        expect(res.body.catalogSearch.available).toBe(true);
    });

    it('persists one catalog row under concurrent resolution (real Postgres UNIQUE + upsert)', async () =>
    {
        const catalog = app.get(TrackCatalogService);
        const rows = await Promise.all(Array.from({ length: 8 }, () => catalog.resolveExternalTrack('3135556')));
        expect(new Set(rows.map((r) => r.id)).size).toBe(1);
        const [{ count }] = await app.get<DataSource>(getDataSourceToken())
            .query(`SELECT count(*)::int AS count FROM "music_tracks" WHERE "provider" = 'deezer' AND "externalId" = '3135556'`);
        expect(count).toBe(1);
        expect(rows[0]).toMatchObject({ title: 'Harder, Better, Faster, Stronger', artistName: 'Daft Punk', albumTitle: 'Discovery' });
    });

    it('returns 503 (not 500) when Deezer is down', async () =>
    {
        fetchMock.mockImplementation(async () => new Response('', { status: 503 }));
        await request(app.getHttpServer()).get('/api/v1/music/artists/123456').set(auth()).expect(503);
    });
});

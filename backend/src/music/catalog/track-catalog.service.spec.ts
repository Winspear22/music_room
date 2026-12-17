import { BadRequestException } from '@nestjs/common';
import { type Repository } from 'typeorm';
import { vi } from 'vitest';
import { mapTrack } from '../deezer/deezer.mapper.js';
import { type MusicTrackEntity } from '../entities/music-track.entity.js';
import { type MusicService } from '../music.service.js';
import { rawTrack } from '../__fixtures__/deezer.fixtures.js';
import { TrackCatalogService } from './track-catalog.service.js';

describe('TrackCatalogService (mocked provider + repository)', () =>
{
    function setup()
    {
        // Simule la contrainte UNIQUE(provider, externalId) de Postgres
        const rows = new Map<string, MusicTrackEntity>();
        let seq = 0;
        const repo = {
            upsert: vi.fn(async (fields: MusicTrackEntity) =>
            {
                const key = `${fields.provider}:${fields.externalId}`;
                const existing = rows.get(key);
                rows.set(key, { ...(existing ?? { id: `uuid-${++seq}`, createdAt: new Date() }), ...fields, updatedAt: new Date() } as MusicTrackEntity);
            }),
            findOne: vi.fn(async ({ where }: { where: { provider: string; externalId: string } }) => rows.get(`${where.provider}:${where.externalId}`) ?? null),
        } as unknown as Repository<MusicTrackEntity>;
        const music = {
            getTrackFresh: vi.fn(async (id: string) =>
            {
                if (!/^\d+$/.test(id))
                    throw new BadRequestException('Invalid track identifier');
                return mapTrack({ ...rawTrack, id: Number(id) });
            }),
        } as unknown as MusicService;
        return { service: new TrackCatalogService(music, repo), repo, music, rows };
    }

    it('persists authoritative server-side metadata (no preview URL stored)', async () =>
    {
        const { service, music } = setup();
        const saved = await service.resolveExternalTrack('3135556');
        expect(music.getTrackFresh).toHaveBeenCalledWith('3135556');
        expect(saved).toMatchObject({
            provider: 'deezer',
            externalId: '3135556',
            title: 'Harder, Better, Faster, Stronger',
            artistName: 'Daft Punk',
            albumTitle: 'Discovery',
            durationSeconds: 224,
            externalUrl: 'https://www.deezer.com/track/3135556',
        });
        expect(saved).not.toHaveProperty('previewUrl');
    });

    it('is idempotent under concurrent resolution of the same track', async () =>
    {
        const { service, rows, repo } = setup();
        const results = await Promise.all(Array.from({ length: 10 }, () => service.resolveExternalTrack('3135556')));
        expect(new Set(results.map((r) => r.id)).size).toBe(1);
        expect(rows.size).toBe(1);
        expect(vi.mocked(repo.upsert).mock.calls[0][1]).toMatchObject({ conflictPaths: ['provider', 'externalId'] });
    });

    it('rejects invalid identifiers and persists nothing', async () =>
    {
        const { service, rows } = setup();
        await expect(service.resolveExternalTrack('not-an-id')).rejects.toBeInstanceOf(BadRequestException);
        expect(rows.size).toBe(0);
    });
});

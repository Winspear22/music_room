// Tests MOCKÉS : Deezer simulé + implémentation en mémoire du port playlists
// (révision optimiste, idempotence, événements, diffusion après commit).
import { BadRequestException, ConflictException, ForbiddenException } from '@nestjs/common';
import { vi } from 'vitest';
import { type TrackCatalogService } from '../catalog/track-catalog.service.js';
import { type MusicTrackEntity } from '../entities/music-track.entity.js';
import { type MusicService } from '../music.service.js';
import { AddProviderTrackService } from './add-provider-track.service.js';
import {
    type AppendCatalogTrackCommand,
    type CollaborativePlaylistPort,
    type PlaylistTrackAdded,
} from './collaborative-playlist.port.js';

class InMemoryPlaylists implements CollaborativePlaylistPort
{
    revision = 0;
    items: { itemId: string; catalogTrackId: string }[] = [];
    events: { revision: number; type: string; itemId: string }[] = [];
    broadcasts: PlaylistTrackAdded[] = [];
    editors = new Set(['owner', 'editor']);
    private idem = new Map<string, PlaylistTrackAdded>();
    private lock: Promise<void> = Promise.resolve();

    async assertCanEdit(_playlistId: string, userId: string): Promise<void>
    {
        if (!this.editors.has(userId))
            throw new ForbiddenException('You cannot edit this playlist');
    }

    // Sérialisation équivalente à SELECT ... FOR UPDATE sur la playlist
    appendCatalogTrack(cmd: AppendCatalogTrackCommand): Promise<PlaylistTrackAdded>
    {
        const run = this.lock.then(async () =>
        {
            const prior = this.idem.get(`${cmd.actorUserId}:${cmd.idempotencyKey}`);
            if (prior)
                return { ...prior, replayed: true };
            if (cmd.expectedRevision !== this.revision)
                throw new ConflictException({ message: 'Playlist revision mismatch', currentRevision: this.revision });
            const itemId = `item-${this.items.length + 1}`;
            this.items.push({ itemId, catalogTrackId: cmd.catalogTrackId });
            this.revision += 1;
            this.events.push({ revision: this.revision, type: 'track.added', itemId });
            const result = { playlistId: cmd.playlistId, itemId, catalogTrackId: cmd.catalogTrackId, position: this.items.length - 1, revision: this.revision, replayed: false };
            this.idem.set(`${cmd.actorUserId}:${cmd.idempotencyKey}`, result);
            return result;
        });
        this.lock = run.then(() => undefined, () => undefined);
        // Diffusion seulement après "commit" réussi, jamais pour un rejeu
        return run.then((r) =>
        {
            if (!r.replayed)
                this.broadcasts.push(r);
            return r;
        });
    }
}

function setup()
{
    const playlists = new InMemoryPlaylists();
    const music = { isValidExternalId: (id: string) => /^[1-9]\d{0,19}$/.test(id) } as unknown as MusicService;
    const resolveExternalTrack = vi.fn(async (externalId: string) =>
        ({ id: `cat-${externalId}`, title: `Track ${externalId}`, artistName: 'Daft Punk' }) as MusicTrackEntity);
    const catalog = { resolveExternalTrack } as unknown as TrackCatalogService;
    return { service: new AddProviderTrackService(music, catalog, playlists), playlists, resolveExternalTrack };
}

const base = { playlistId: 'p1', userId: 'editor', externalTrackId: '3135556', expectedRevision: 0, idempotencyKey: 'k1' };

describe('AddProviderTrackService (adding Deezer tracks to collaborative playlists)', () =>
{
    it('adds a track: catalog id persisted, revision bumped, event written, broadcast after commit', async () =>
    {
        const { service, playlists, resolveExternalTrack } = setup();
        const res = await service.execute(base);
        expect(resolveExternalTrack).toHaveBeenCalledWith('3135556');
        expect(res).toMatchObject({ revision: 1, position: 0, catalogTrackId: 'cat-3135556', replayed: false, track: { title: 'Track 3135556' } });
        expect(playlists.events).toEqual([{ revision: 1, type: 'track.added', itemId: 'item-1' }]);
        expect(playlists.broadcasts).toHaveLength(1);
        expect(playlists.broadcasts[0]).toMatchObject({ playlistId: 'p1', revision: 1 });
    });

    it('rejects unauthorized users before any provider call', async () =>
    {
        const { service, playlists, resolveExternalTrack } = setup();
        await expect(service.execute({ ...base, userId: 'stranger' })).rejects.toBeInstanceOf(ForbiddenException);
        expect(resolveExternalTrack).not.toHaveBeenCalled();
        expect(playlists.items).toHaveLength(0);
        expect(playlists.broadcasts).toHaveLength(0);
    });

    it('rejects invalid external identifiers', async () =>
    {
        const { service, resolveExternalTrack } = setup();
        await expect(service.execute({ ...base, externalTrackId: '../1' })).rejects.toBeInstanceOf(BadRequestException);
        expect(resolveExternalTrack).not.toHaveBeenCalled();
    });

    it('is idempotent: replaying the same key adds nothing and broadcasts nothing', async () =>
    {
        const { service, playlists } = setup();
        const first = await service.execute(base);
        const replay = await service.execute(base);
        expect(replay).toMatchObject({ itemId: first.itemId, revision: 1, replayed: true });
        expect(playlists.items).toHaveLength(1);
        expect(playlists.broadcasts).toHaveLength(1);
    });

    it('protects concurrent additions with the revision: one wins, the others get 409', async () =>
    {
        const { service, playlists } = setup();
        const results = await Promise.allSettled(
            ['1', '2', '3', '4', '5'].map((id, i) => service.execute({ ...base, externalTrackId: id, idempotencyKey: `k${i}` })),
        );
        const ok = results.filter((r) => r.status === 'fulfilled');
        const conflicts = results.filter((r) => r.status === 'rejected' && r.reason instanceof ConflictException);
        expect(ok).toHaveLength(1);
        expect(conflicts).toHaveLength(4);
        expect(playlists.revision).toBe(1);
        expect(playlists.broadcasts).toHaveLength(1);
    });

    it('lets clients retry with the latest revision so every concurrent add eventually lands once', async () =>
    {
        const { service, playlists } = setup();
        const addWithRetry = async (id: string) =>
        {
            for (let attempt = 0; attempt < 10; attempt++)
            {
                try
                {
                    return await service.execute({ ...base, externalTrackId: id, idempotencyKey: `key-${id}`, expectedRevision: playlists.revision });
                }
                catch (err)
                {
                    if (!(err instanceof ConflictException))
                        throw err;
                }
            }
            throw new Error('gave up');
        };
        await Promise.all(['1', '2', '3', '4', '5'].map(addWithRetry));
        expect(playlists.revision).toBe(5);
        expect(new Set(playlists.items.map((i) => i.catalogTrackId)).size).toBe(5);
        expect(playlists.broadcasts.map((b) => b.revision)).toEqual([1, 2, 3, 4, 5]);
    });

    it('does not persist or broadcast when the provider is down (playlist stays consistent)', async () =>
    {
        const { service, playlists, resolveExternalTrack } = setup();
        resolveExternalTrack.mockRejectedValueOnce(new Error('Deezer down'));
        await expect(service.execute(base)).rejects.toThrow('Deezer down');
        expect(playlists.revision).toBe(0);
        expect(playlists.broadcasts).toHaveLength(0);
    });
});

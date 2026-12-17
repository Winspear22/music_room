import { PlaybackQueue, type QueueItem } from './playback-queue.js';

const items: QueueItem[] = ['a', 'b', 'c', 'd'].map((t) => ({ entryId: `e-${t}`, trackId: t }));
const ids = (list: (QueueItem | null)[]) => list.map((i) => i?.trackId ?? null);

// RNG déterministe pour des tests reproductibles
function seeded(seed = 42)
{
    let s = seed;
    return () => ((s = (s * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
}

describe('PlaybackQueue (radio foundation)', () =>
{
    it('plays sequentially and stops at the end when repeat is off', () =>
    {
        const q = new PlaybackQueue(items);
        expect(ids([q.current(), q.next(), q.next(), q.next(), q.next()])).toEqual(['a', 'b', 'c', 'd', null]);
    });

    it('goes back with previous and clamps at the start', () =>
    {
        const q = new PlaybackQueue(items);
        q.next();
        expect(ids([q.previous(), q.previous()])).toEqual(['a', 'a']);
    });

    it('repeat all wraps in both directions', () =>
    {
        const q = new PlaybackQueue(items);
        q.setRepeat('all');
        expect(q.previous()?.trackId).toBe('d');
        expect(q.next()?.trackId).toBe('a');
    });

    it('repeat one replays on natural end but lets the user skip', () =>
    {
        const q = new PlaybackQueue(items);
        q.setRepeat('one');
        expect(q.onTrackEnded()?.trackId).toBe('a');
        expect(q.next()?.trackId).toBe('b');
    });

    it('shuffle keeps the current track and visits every track once', () =>
    {
        const q = new PlaybackQueue(items, seeded());
        q.next(); // b
        q.setShuffle(true);
        expect(q.current()?.trackId).toBe('b');
        const seen = ids([q.current(), ...q.upcoming()]).sort((x, y) => String(x).localeCompare(String(y)));
        expect(seen).toEqual(['a', 'b', 'c', 'd']);
        q.setShuffle(false);
        expect(q.current()?.trackId).toBe('b');
        expect(ids(q.upcoming())).toEqual(['c', 'd']);
    });

    it('supports a dynamic queue: enqueue, play next, remove, jump', () =>
    {
        const q = new PlaybackQueue(items.slice(0, 2));
        q.enqueue({ entryId: 'e-x', trackId: 'x' }, true);
        q.enqueue({ entryId: 'e-y', trackId: 'y' });
        q.enqueue({ entryId: 'e-y', trackId: 'y' }); // idempotent
        expect(ids([q.current(), ...q.upcoming()])).toEqual(['a', 'x', 'b', 'y']);
        q.remove('e-a');
        expect(q.current()?.trackId).toBe('x');
        expect(q.jumpTo('e-y')?.trackId).toBe('y');
        q.remove('e-x');
        expect(q.current()?.trackId).toBe('y');
    });

    it('round-trips its state for persistence', () =>
    {
        const q = new PlaybackQueue(items);
        q.next();
        q.setRepeat('all');
        const restored = PlaybackQueue.fromState(q.snapshot());
        expect(restored.current()?.trackId).toBe('b');
        expect(restored.snapshot().repeat).toBe('all');
    });

    it('handles an empty queue', () =>
    {
        const q = new PlaybackQueue();
        expect([q.current(), q.next(), q.previous()]).toEqual([null, null, null]);
        q.enqueue(items[0]);
        expect(q.current()?.trackId).toBe('a');
    });
});

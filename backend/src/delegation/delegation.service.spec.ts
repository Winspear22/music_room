import { BadRequestException } from '@nestjs/common';
import { describe, expect, it } from 'vitest';
import { PlayerAction } from './dto/delegation.dto.js';
import { PlayerStatus } from './entities/player-session.entity.js';
import { reduceTransport } from './delegation.service.js';

const base = { trackIndex: 1, status: PlayerStatus.PAUSED, positionMs: 5000 };

describe('reduceTransport', () =>
{
    it('plays and pauses', () =>
    {
        expect(reduceTransport(base, PlayerAction.PLAY, 3).status).toBe(PlayerStatus.PLAYING);
        expect(reduceTransport({ ...base, status: PlayerStatus.PLAYING }, PlayerAction.PAUSE, 3).status).toBe(PlayerStatus.PAUSED);
    });

    it('next/previous move and reset position, clamped to the playlist', () =>
    {
        expect(reduceTransport(base, PlayerAction.NEXT, 3)).toMatchObject({ trackIndex: 2, positionMs: 0 });
        expect(reduceTransport({ ...base, trackIndex: 2 }, PlayerAction.NEXT, 3).trackIndex).toBe(2);
        expect(reduceTransport(base, PlayerAction.PREVIOUS, 3).trackIndex).toBe(0);
        expect(reduceTransport({ ...base, trackIndex: 0 }, PlayerAction.PREVIOUS, 3).trackIndex).toBe(0);
    });

    it('seeks', () =>
    {
        expect(reduceTransport(base, PlayerAction.SEEK, 3, 12000).positionMs).toBe(12000);
    });

    it('rejects transport commands without tracks', () =>
    {
        expect(() => reduceTransport(base, PlayerAction.PLAY, 0)).toThrow(BadRequestException);
    });
});

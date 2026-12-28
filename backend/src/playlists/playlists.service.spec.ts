import { describe, expect, it } from 'vitest';
import { CollaboratorRole } from './entities/playlist-collaborator.entity.js';
import { PlaylistVisibility } from './entities/playlist.entity.js';
import { canEdit, canView, clampPosition, resolveRole } from './playlists.service.js';

describe('playlist rights', () =>
{
    const pl = { ownerId: 'owner' };

    it('resolves owner, collaborator and stranger', () =>
    {
        expect(resolveRole(pl, 'owner', null)).toBe('OWNER');
        expect(resolveRole(pl, 'u2', CollaboratorRole.EDITOR)).toBe('EDITOR');
        expect(resolveRole(pl, 'u3', null)).toBeNull();
    });

    it('private playlists are visible only to owner and guests', () =>
    {
        const priv = { visibility: PlaylistVisibility.PRIVATE };
        expect(canView(priv, null)).toBe(false);
        expect(canView(priv, 'VIEWER')).toBe(true);
        expect(canView(priv, 'OWNER')).toBe(true);
    });

    it('public playlists are visible to everyone but editable only with rights', () =>
    {
        const pub = { visibility: PlaylistVisibility.PUBLIC };
        expect(canView(pub, null)).toBe(true);
        expect(canEdit(null)).toBe(false);
        expect(canEdit('VIEWER')).toBe(false);
        expect(canEdit('EDITOR')).toBe(true);
        expect(canEdit('OWNER')).toBe(true);
    });

    it('clamps move positions', () =>
    {
        expect(clampPosition(-3, 4)).toBe(0);
        expect(clampPosition(2, 4)).toBe(2);
        expect(clampPosition(99, 4)).toBe(4);
    });
});

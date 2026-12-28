import { describe, expect, it } from 'vitest';
import { mapDeezerTrack } from './music.service.js';

describe('mapDeezerTrack', () =>
{
    it('maps a Deezer payload', () =>
    {
        expect(mapDeezerTrack({
            id: 3135556, title: 'Harder', duration: 224, preview: 'https://p/x.mp3',
            artist: { name: 'Daft Punk' }, album: { cover_medium: 'https://c/y.jpg' },
        })).toEqual({
            provider: 'deezer', externalId: '3135556', title: 'Harder', artist: 'Daft Punk',
            durationSec: 224, cover: 'https://c/y.jpg', previewUrl: 'https://p/x.mp3',
        });
    });

    it('drops entries without id or title and tolerates missing fields', () =>
    {
        expect(mapDeezerTrack({ title: 'x' })).toBeNull();
        expect(mapDeezerTrack({ id: 1 })).toBeNull();
        expect(mapDeezerTrack({ id: 1, title: 't' })?.previewUrl).toBeNull();
    });
});

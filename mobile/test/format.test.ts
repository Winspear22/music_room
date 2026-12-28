import { describe, expect, it } from 'vitest';
import { formatDuration } from '../src/utils/format';

describe('formatDuration', () =>
{
    it('formats seconds as m:ss', () =>
    {
        expect(formatDuration(0)).toBe('0:00');
        expect(formatDuration(65)).toBe('1:05');
        expect(formatDuration(224)).toBe('3:44');
    });

    it('returns an empty string when unknown', () =>
    {
        expect(formatDuration(null)).toBe('');
    });
});

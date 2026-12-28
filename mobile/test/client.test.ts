import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
    ApiError,
    apiRequest,
    authRequest,
    clearInFlightRefresh,
    extractQueryToken,
    isHttpUrl,
    isValidTokenPair,
    normalizeBaseUrl,
} from '../src/api/client';
import { mockFetch } from './helpers';

const BASE = 'http://api.test/api/v1';

beforeEach(() => clearInFlightRefresh());
afterEach(() => vi.unstubAllGlobals());

describe('url helpers', () =>
{
    it('accepts only http(s) urls', () =>
    {
        expect(isHttpUrl('https://a.b')).toBe(true);
        expect(isHttpUrl('javascript:alert(1)')).toBe(false);
        expect(isHttpUrl('file:///etc/passwd')).toBe(false);
        expect(isHttpUrl('not a url')).toBe(false);
    });

    it('normalizes the base url and rejects bad ones', () =>
    {
        expect(normalizeBaseUrl('  http://x.y/api/v1// ')).toBe('http://x.y/api/v1');
        expect(() => normalizeBaseUrl('ftp://x')).toThrow();
    });

    it('extracts a token from a mail link or returns the raw code', () =>
    {
        expect(extractQueryToken('http://m/verify?token=abc%20d&x=1')).toBe('abc d');
        expect(extractQueryToken('rawcode')).toBe('rawcode');
        expect(extractQueryToken('http://m?token=%E0%A4%A')).toBe('%E0%A4%A');
    });

    it('validates token pairs', () =>
    {
        expect(isValidTokenPair({ accessToken: 'a', refreshToken: 'r' })).toBe(true);
        expect(isValidTokenPair({ accessToken: 'a' })).toBe(false);
        expect(isValidTokenPair(null)).toBe(false);
    });
});

describe('apiRequest', () =>
{
    it('sends app headers, bearer token and a JSON body', async () =>
    {
        const calls = mockFetch({ body: { ok: true } });
        const res = await apiRequest<{ ok: boolean }>(BASE, '/x', { method: 'POST', body: { a: 1 }, accessToken: 'tok' });
        expect(res).toEqual({ ok: true });
        expect(calls[0]).toMatchObject({ url: `${BASE}/x`, method: 'POST', body: { a: 1 } });
        expect(calls[0].headers).toMatchObject({
            Authorization: 'Bearer tok',
            'Content-Type': 'application/json',
            'X-App-Platform': 'android',
        });
    });

    it('returns undefined on 204', async () =>
    {
        mockFetch({ status: 204 });
        expect(await apiRequest(BASE, '/x', { method: 'DELETE' })).toBeUndefined();
    });

    it('turns server errors into ApiError with the joined validation messages', async () =>
    {
        mockFetch({ status: 400, body: { message: ['name too short', 'bad field'] } });
        await expect(apiRequest(BASE, '/x')).rejects.toMatchObject({ status: 400, message: 'name too short\nbad field' });
    });

    it('maps 429 to a friendly message', async () =>
    {
        mockFetch({ status: 429, body: {} });
        await expect(apiRequest(BASE, '/x')).rejects.toBeInstanceOf(ApiError);
    });

    it('rejects a non-JSON success body and network failures', async () =>
    {
        mockFetch({ raw: '<html>' });
        await expect(apiRequest(BASE, '/x')).rejects.toThrow(/non JSON/);
        vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('down'); }));
        await expect(apiRequest(BASE, '/x')).rejects.toThrow(/impossible/);
    });
});

describe('authRequest', () =>
{
    const tokens = { accessToken: 'old', refreshToken: 'ref' };
    const fresh = { accessToken: 'new', refreshToken: 'ref2' };

    it('refreshes once on 401 and retries with the new token', async () =>
    {
        const calls = mockFetch({ status: 401, body: { message: 'expired' } }, { body: fresh }, { body: { data: 1 } });
        const saved = vi.fn(async () => {});
        const res = await authRequest<{ data: number }>(BASE, '/me', tokens, saved);
        expect(res).toEqual({ data: 1 });
        expect(saved).toHaveBeenCalledWith(fresh);
        expect(calls.map((c) => c.url)).toEqual([`${BASE}/me`, `${BASE}/auth/refresh`, `${BASE}/me`]);
        expect(calls[2].headers.Authorization).toBe('Bearer new');
    });

    it('shares one refresh between parallel 401s', async () =>
    {
        // 2 requêtes en 401, 1 seul refresh, 2 retries
        const calls = mockFetch({ status: 401, body: {} }, { status: 401, body: {} }, { body: fresh }, { body: { n: 1 } });
        await Promise.all([
            authRequest(BASE, '/a', tokens, async () => {}),
            authRequest(BASE, '/b', tokens, async () => {}),
        ]);
        expect(calls.filter((c) => c.url.endsWith('/auth/refresh'))).toHaveLength(1);
    });

    it('does not refresh on non-401 errors', async () =>
    {
        const calls = mockFetch({ status: 403, body: { message: 'no' } });
        await expect(authRequest(BASE, '/x', tokens, async () => {})).rejects.toMatchObject({ status: 403 });
        expect(calls).toHaveLength(1);
    });

    it('fails with 401 when the refresh response is invalid', async () =>
    {
        mockFetch({ status: 401, body: {} }, { body: { nope: true } });
        await expect(authRequest(BASE, '/x', tokens, async () => {})).rejects.toMatchObject({ status: 401 });
    });
});

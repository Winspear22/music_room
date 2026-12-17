import { vi } from 'vitest';
import { type RedisService } from '../../redis/redis.service.js';
import { MusicProviderError } from '../music-provider.errors.js';
import { jsonResponse, rawTrack } from '../__fixtures__/deezer.fixtures.js';
import { DeezerHttpClient, type FetchLike } from './deezer-http.client.js';

const config = {
    deezer: { timeoutMs: 50, maxRetries: 2, retryBaseDelayMs: 1, outboundLimit: 40, outboundWindowSeconds: 5 },
    cache: { searchTtlSeconds: 300, metadataTtlSeconds: 3600 },
};

function setup(fetchImpl: FetchLike, hits = 1)
{
    const fetchFn = vi.fn(fetchImpl);
    const redis = { incrWithExpiry: vi.fn().mockResolvedValue(hits) } as unknown as RedisService;
    return { client: new DeezerHttpClient(config, redis, fetchFn), fetchFn, redis };
}

async function kindOf(p: Promise<unknown>): Promise<string>
{
    try
    {
        await p;
        return 'resolved';
    }
    catch (err)
    {
        return err instanceof MusicProviderError ? err.kind : 'other';
    }
}

describe('DeezerHttpClient (mocked provider)', () =>
{
    it('calls only api.deezer.com with redirects disabled and a timeout signal', async () =>
    {
        const { client, fetchFn } = setup(async () => jsonResponse(rawTrack));
        await client.get('/track/3135556');
        const [url, init] = fetchFn.mock.calls[0];
        expect(url).toBe('https://api.deezer.com/track/3135556');
        expect(init?.redirect).toBe('error');
        expect(init?.signal).toBeInstanceOf(AbortSignal);
    });

    it('refuses any path outside the allowlist (SSRF protection)', async () =>
    {
        const { client, fetchFn } = setup(async () => jsonResponse({}));
        for (const path of ['//evil.com/x', '/user/me', '/track/1/../../x', 'https://evil.com', '/track/abc', '/oauth/access_token.php'])
            expect(await kindOf(client.get(path))).toBe('bad_request');
        expect(fetchFn).not.toHaveBeenCalled();
    });

    it('encodes user input as query parameters only', () =>
    {
        const { client } = setup(async () => jsonResponse({}));
        const url = client.buildUrl('/search/track', { q: 'a&index=999#@evil.com/' });
        expect(url.origin).toBe('https://api.deezer.com');
        expect(url.searchParams.get('q')).toBe('a&index=999#@evil.com/');
        expect(url.searchParams.get('index')).toBeNull();
    });

    it('retries a timeout a bounded number of times then reports a timeout', async () =>
    {
        const { client, fetchFn } = setup(async () =>
        {
            throw Object.assign(new Error('timeout'), { name: 'TimeoutError' });
        });
        expect(await kindOf(client.get('/track/1'))).toBe('timeout');
        expect(fetchFn).toHaveBeenCalledTimes(3); // 1 + 2 retries
    });

    it('aborts a hanging request with the configured timeout', async () =>
    {
        const { client } = setup((_u, init) => new Promise((_resolve, reject) =>
        {
            init?.signal?.addEventListener('abort', () => reject(init.signal?.reason));
        }));
        expect(await kindOf(client.get('/track/1'))).toBe('timeout');
    });

    it('recovers when a transient 5xx is followed by a success', async () =>
    {
        let calls = 0;
        const { client, fetchFn } = setup(async () => (++calls === 1 ? jsonResponse({}, 503) : jsonResponse(rawTrack)));
        await expect(client.get('/track/3135556')).resolves.toMatchObject({ id: 3135556 });
        expect(fetchFn).toHaveBeenCalledTimes(2);
    });

    it('maps Deezer in-body errors and does not retry permanent ones', async () =>
    {
        const notFound = setup(async () => jsonResponse({ error: { type: 'DataException', message: 'no data', code: 800 } }));
        expect(await kindOf(notFound.client.get('/track/999999999'))).toBe('not_found');
        expect(notFound.fetchFn).toHaveBeenCalledTimes(1);

        const badParam = setup(async () => jsonResponse({ error: { type: 'ParameterException', code: 501 } }));
        expect(await kindOf(badParam.client.get('/search/track'))).toBe('bad_request');

        const quota = setup(async () => jsonResponse({ error: { type: 'Exception', message: 'Quota limit exceeded', code: 4 } }));
        expect(await kindOf(quota.client.get('/track/1'))).toBe('rate_limited');
        expect(quota.fetchFn).toHaveBeenCalledTimes(3); // quota = transitoire, retry borné
    });

    it('reports invalid (non JSON) responses', async () =>
    {
        const { client } = setup(async () => new Response('<html>', { status: 200 }));
        expect(await kindOf(client.get('/track/1'))).toBe('invalid_response');
    });

    it('stops before calling Deezer when the shared outbound quota is exhausted', async () =>
    {
        const { client, fetchFn } = setup(async () => jsonResponse(rawTrack), 41);
        expect(await kindOf(client.get('/track/1'))).toBe('rate_limited');
        expect(fetchFn).not.toHaveBeenCalled();
    });

    it('still works when Redis is down (fail-open outbound quota)', async () =>
    {
        const { client, redis } = setup(async () => jsonResponse(rawTrack));
        vi.mocked(redis.incrWithExpiry).mockRejectedValue(new Error('ECONNREFUSED'));
        await expect(client.get('/track/1')).resolves.toBeDefined();
    });
});

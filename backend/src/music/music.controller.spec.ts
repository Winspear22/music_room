import { BadRequestException, HttpException, ServiceUnavailableException, ValidationPipe } from '@nestjs/common';
import { type ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { vi } from 'vitest';
import { RATE_LIMIT_KEY, RateLimitGuard } from '../common/guards/rate-limit.guard.js';
import { type RedisService } from '../redis/redis.service.js';
import { SearchMusicQueryDto } from './dto/search-music.dto.js';
import { MusicController, ProviderIdPipe } from './music.controller.js';

const pipe = new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true });
const validate = (query: Record<string, unknown>) =>
    pipe.transform(query, { type: 'query', metatype: SearchMusicQueryDto }) as Promise<SearchMusicQueryDto>;

describe('Music search input validation', () =>
{
    it('applies defaults and converts pagination numbers', async () =>
    {
        const dto = await validate({ q: '  daft punk ', index: '20', limit: '5' });
        expect(dto).toMatchObject({ q: 'daft punk', type: 'track', field: 'any', index: 20, limit: 5 });
    });

    it.each([
        [{}],
        [{ q: '' }],
        [{ q: '   ' }],
        [{ q: 'a'.repeat(101) }],
        [{ q: 'ok\u0000' }],
        [{ q: 'ok', type: 'playlist' }],
        [{ q: 'ok', field: 'genre' }],
        [{ q: 'ok', limit: '0' }],
        [{ q: 'ok', limit: '51' }],
        [{ q: 'ok', index: '-1' }],
        [{ q: 'ok', index: '1001' }],
        [{ q: 'ok', limit: 'ten' }],
        [{ q: 'ok', extra: '1' }],
    ])('rejects invalid query %j', async (query) =>
    {
        await expect(validate(query)).rejects.toBeInstanceOf(BadRequestException);
    });

    it('rejects invalid identifiers in the path', () =>
    {
        const idPipe = new ProviderIdPipe();
        expect(idPipe.transform('3135556')).toBe('3135556');
        for (const bad of ['abc', '0', '-3', '1;DROP', '..%2f', ''])
            expect(() => idPipe.transform(bad)).toThrow(BadRequestException);
    });
});

describe('Music endpoints rate limiting', () =>
{
    function contextFor(handler: (...args: never[]) => unknown, userId = 'u1')
    {
        const res = { setHeader: vi.fn() };
        const ctx = {
            getHandler: () => handler,
            getClass: () => MusicController,
            switchToHttp: () => ({ getRequest: () => ({ ip: '1.2.3.4', user: { id: userId } }), getResponse: () => res }),
        } as unknown as ExecutionContext;
        return { ctx, res };
    }

    it('declares limits on every music route', () =>
    {
        const reflector = new Reflector();
        const proto = MusicController.prototype;
        for (const name of ['capabilities', 'search', 'getTrack', 'getPreview', 'getArtist', 'getAlbum'] as const)
            expect(reflector.get(RATE_LIMIT_KEY, proto[name])).toBeDefined();
        expect(reflector.get(RATE_LIMIT_KEY, proto.search)).toEqual({ limit: 30, windowSeconds: 60 });
    });

    it('blocks the 31st search in a minute with 429 and Retry-After, per user', async () =>
    {
        const counters = new Map<string, number>();
        const redis = {
            incrWithExpiry: vi.fn(async (k: string) =>
            {
                counters.set(k, (counters.get(k) ?? 0) + 1);
                return counters.get(k)!;
            }),
        } as unknown as RedisService;
        const guard = new RateLimitGuard(new Reflector(), redis);
        const { ctx, res } = contextFor(MusicController.prototype.search);
        for (let i = 0; i < 30; i++)
            await expect(guard.canActivate(ctx)).resolves.toBe(true);
        const err = await guard.canActivate(ctx).catch((e: unknown) => e);
        expect(err).toBeInstanceOf(HttpException);
        expect((err as HttpException).getStatus()).toBe(429);
        expect(res.setHeader).toHaveBeenCalledWith('Retry-After', '60');
        // autre utilisateur : compteur indépendant
        await expect(guard.canActivate(contextFor(MusicController.prototype.search, 'u2').ctx)).resolves.toBe(true);
    });

    it('fails closed with 503 when the rate limiter is unavailable', async () =>
    {
        const redis = { incrWithExpiry: vi.fn().mockRejectedValue(new Error('down')) } as unknown as RedisService;
        const guard = new RateLimitGuard(new Reflector(), redis);
        await expect(guard.canActivate(contextFor(MusicController.prototype.getTrack).ctx)).rejects.toBeInstanceOf(ServiceUnavailableException);
    });
});

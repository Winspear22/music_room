/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   jwt-auth.guard.spec.ts                             :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: adnen <adnen@student.42.fr>                +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/14 04:35:00 by adnen             #+#    #+#             */
/*   Updated: 2026/12/14 04:35:00 by adnen            ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import { type ExecutionContext, ServiceUnavailableException, UnauthorizedException } from '@nestjs/common';
import { type Reflector } from '@nestjs/core';
import { type JwtService } from '@nestjs/jwt';
import { vi } from 'vitest';
import { type RedisService } from '../../redis/redis.service.js';
import { JwtAuthGuard } from './jwt-auth.guard.js';

const VALID_UUID = '11111111-1111-4111-8111-111111111111';

function createContext(authHeader?: string): { ctx: ExecutionContext; req: Record<string, unknown> }
{
    const req: Record<string, unknown> = {
        headers: { authorization: authHeader },
    };
    const ctx = {
        getHandler: () => ({}),
        getClass: () => ({}),
        switchToHttp: () => ({ getRequest: () => req }),
    } as unknown as ExecutionContext;
    return { ctx, req };
}

describe('JwtAuthGuard (Pack 1 revocation)', () =>
{
    it('rejects a token whose jti is blacklisted in Redis', async () =>
    {
        const verifyAsync = vi.fn().mockResolvedValue({
            sub: VALID_UUID,
            email: 'alice@test.local',
            jti: 'jti-revoked',
            iatMs: 2_000_000,
        });
        const redisGet = vi.fn().mockImplementation((key: string) =>
        {
            if (key === 'auth:revoked_jti:jti-revoked')
                return Promise.resolve('1');
            return Promise.resolve(null);
        });
        const reflector = { getAllAndOverride: vi.fn().mockReturnValue(false) } as unknown as Reflector;
        const guard = new JwtAuthGuard(
            { verifyAsync } as unknown as JwtService,
            reflector,
            { get: redisGet } as unknown as RedisService,
        );

        const { ctx } = createContext('Bearer valid.jwt.token');
        await expect(guard.canActivate(ctx)).rejects.toThrow(UnauthorizedException);
    });

    it('rejects tokens issued at or before revoked_after and accepts newer ones in the same second', async () =>
    {
        const revokedAtMs = 1_700_000_000_500;
        const redisGet = vi.fn().mockImplementation((key: string) =>
        {
            if (key === `auth:revoked_after:${VALID_UUID}`)
                return Promise.resolve(String(revokedAtMs));
            return Promise.resolve(null);
        });
        const reflector = { getAllAndOverride: vi.fn().mockReturnValue(false) } as unknown as Reflector;

        const verifyOld = vi.fn().mockResolvedValue({
            sub: VALID_UUID,
            email: 'alice@test.local',
            jti: 'jti-old',
            iat: 1_700_000_000,
            iatMs: 1_700_000_000_200,
        });
        const guardOld = new JwtAuthGuard(
            { verifyAsync: verifyOld } as unknown as JwtService,
            reflector,
            { get: redisGet } as unknown as RedisService,
        );
        await expect(guardOld.canActivate(createContext('Bearer old.jwt').ctx)).rejects.toThrow(UnauthorizedException);

        const verifyNew = vi.fn().mockResolvedValue({
            sub: VALID_UUID,
            email: 'alice@test.local',
            jti: 'jti-new',
            iat: 1_700_000_000,
            iatMs: 1_700_000_000_800,
        });
        const guardNew = new JwtAuthGuard(
            { verifyAsync: verifyNew } as unknown as JwtService,
            reflector,
            { get: redisGet } as unknown as RedisService,
        );
        const { ctx, req } = createContext('Bearer new.jwt');
        await expect(guardNew.canActivate(ctx)).resolves.toBe(true);
        expect(req.user).toEqual({ id: VALID_UUID, email: 'alice@test.local', jti: 'jti-new' });
    });

    it('fails closed with 503 when Redis is unreachable', async () =>
    {
        const verifyAsync = vi.fn().mockResolvedValue({
            sub: VALID_UUID,
            email: 'alice@test.local',
            jti: 'jti-1',
            iatMs: 2_000_000,
        });
        const redisGet = vi.fn().mockRejectedValue(new Error('ECONNREFUSED'));
        const reflector = { getAllAndOverride: vi.fn().mockReturnValue(false) } as unknown as Reflector;
        const guard = new JwtAuthGuard(
            { verifyAsync } as unknown as JwtService,
            reflector,
            { get: redisGet } as unknown as RedisService,
        );

        await expect(guard.canActivate(createContext('Bearer valid.jwt').ctx)).rejects.toThrow(
            ServiceUnavailableException,
        );
    });
});

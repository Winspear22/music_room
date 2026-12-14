/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   session.service.ts                                 :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: adnen <adnen@student.42.fr>                +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/07 03:00:07 by adnen             #+#    #+#             */
/*   Updated: 2026/12/07 04:03:52 by adnen            ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import { Inject, Injectable, Logger, UnauthorizedException } from '@nestjs/common';
import { type ConfigType } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { DataSource, IsNull, Repository } from 'typeorm';
import authConfig from '../config/auth.config.js';
import { RedisService } from '../redis/redis.service.js';
import { User } from '../users/entities/user.entity.js';
import { RefreshToken } from './entities/refresh-token.entity.js';

export interface SessionMeta
{
    ip?: string;
    userAgent?: string;
}

export interface AuthTokensResponse
{
    accessToken: string;
    refreshToken: string;
    tokenType: 'Bearer';
    expiresIn: number;
}

@Injectable()
export class SessionService
{
    private readonly logger = new Logger(SessionService.name);

    constructor(
        @InjectRepository(RefreshToken)
        private readonly refreshTokensRepo: Repository<RefreshToken>,
        private readonly jwtService: JwtService,
        private readonly dataSource: DataSource,
        private readonly redisService: RedisService,
        @Inject(authConfig.KEY)
        private readonly config: ConfigType<typeof authConfig>,
    ) {}

    private sha256(raw: string): string
    {
        return createHash('sha256').update(raw).digest('hex');
    }

    // Crée un Access JWT (15m) + un Refresh Token (14j, stocké haché SHA-256 en BDD)
    async issueTokens(
        user: Pick<User, 'id' | 'email'>,
        meta: SessionMeta = {},
        existingFamilyId?: string,
    ): Promise<AuthTokensResponse>
    {
        const accessToken = await this.jwtService.signAsync({
            sub: user.id,
            email: user.email,
            jti: randomUUID(),
            iatMs: Date.now(),
        });
        const rawRefresh = randomBytes(48).toString('hex');
        const expiresAt = new Date(Date.now() + this.config.refreshTokenTtlDays * 86_400_000);

        await this.refreshTokensRepo.save(
            this.refreshTokensRepo.create({
                userId: user.id,
                tokenHash: this.sha256(rawRefresh),
                familyId: existingFamilyId ?? randomUUID(),
                replacedByTokenId: null,
                revokedAt: null,
                expiresAt,
                ip: meta.ip?.slice(0, 45) ?? null,
                userAgent: meta.userAgent?.slice(0, 255) ?? null,
            }),
        );

        return {
            accessToken,
            refreshToken: rawRefresh,
            tokenType: 'Bearer',
            expiresIn: this.config.jwtAccessTtlSeconds,
        };
    }

    // Rotation atomique du Refresh Token (FOR UPDATE anti-TOCTOU) + détection de vol (familyId)
    async refresh(rawRefresh: string, meta: SessionMeta): Promise<AuthTokensResponse>
    {
        const tokenHash = this.sha256(rawRefresh);
        const newRawRefresh = randomBytes(48).toString('hex');
        const newExpiresAt = new Date(Date.now() + this.config.refreshTokenTtlDays * 86_400_000);

        const outcome = await this.dataSource.transaction(async (manager) =>
        {
            // Verrou SQL pessimiste : sérialise 2 requêtes refresh simultanées sur le même token
            const existing = await manager
                .createQueryBuilder(RefreshToken, 'rt')
                .setLock('pessimistic_write')
                .where('rt.tokenHash = :tokenHash', { tokenHash })
                .getOne();

            if (!existing)
                return { status: 'invalid' as const };

            if (existing.revokedAt !== null)
                return { status: 'reused' as const, familyId: existing.familyId, userId: existing.userId };

            if (existing.expiresAt <= new Date())
                return { status: 'expired' as const };

            const user = await manager.findOne(User, {
                where: { id: existing.userId },
                select: { id: true, email: true },
            });
            if (!user)
                return { status: 'invalid' as const };

            const replacement = await manager.save(
                RefreshToken,
                manager.create(RefreshToken, {
                    userId: existing.userId,
                    tokenHash: this.sha256(newRawRefresh),
                    familyId: existing.familyId,
                    replacedByTokenId: null,
                    revokedAt: null,
                    expiresAt: newExpiresAt,
                    ip: meta.ip?.slice(0, 45) ?? null,
                    userAgent: meta.userAgent?.slice(0, 255) ?? null,
                }),
            );
            await manager.update(RefreshToken, existing.id, {
                revokedAt: new Date(),
                replacedByTokenId: replacement.id,
            });
            return { status: 'ok' as const, user };
        });

        if (outcome.status === 'invalid')
            throw new UnauthorizedException('Invalid refresh token');
        if (outcome.status === 'expired')
            throw new UnauthorizedException('Refresh token expired');
        if (outcome.status === 'reused')
        {
            // Exécuté hors transaction rollbackée pour garantir la révocation effective en BDD + Redis
            this.logger.warn(`Refresh reuse detected for family ${outcome.familyId}`);
            await this.refreshTokensRepo.update(
                { familyId: outcome.familyId, revokedAt: IsNull() },
                { revokedAt: new Date() },
            );
            await this.revokeAllAccessTokens(outcome.userId);
            throw new UnauthorizedException('Session compromised, please log in again');
        }

        const accessToken = await this.jwtService.signAsync({
            sub: outcome.user.id,
            email: outcome.user.email,
            jti: randomUUID(),
            iatMs: Date.now(),
        });

        return {
            accessToken,
            refreshToken: newRawRefresh,
            tokenType: 'Bearer',
            expiresIn: this.config.jwtAccessTtlSeconds,
        };
    }

    // Invalide immédiatement tous les Access JWT émis avant maintenant (précision ms)
    async revokeAllAccessTokens(userId: string): Promise<void>
    {
        const ttlSeconds = Math.max(60, this.config.jwtAccessTtlSeconds);
        await this.redisService.set(`auth:revoked_after:${userId}`, String(Date.now()), ttlSeconds);
    }

    // Blackliste un Access JWT précis (jti) dans Redis jusqu'à son expiration naturelle
    async revokeAccessToken(rawAuthHeader?: string): Promise<void>
    {
        if (!rawAuthHeader || !rawAuthHeader.startsWith('Bearer '))
            return;
        const token = rawAuthHeader.slice(7);
        try
        {
            const payload = await this.jwtService.verifyAsync<{ jti?: string; exp?: number }>(token, {
                algorithms: ['HS256'],
            });
            if (typeof payload.jti !== 'string' || !payload.jti || typeof payload.exp !== 'number')
                return;
            const remainingSec = Math.ceil(payload.exp - Date.now() / 1000);
            if (remainingSec > 0)
                await this.redisService.set(`auth:revoked_jti:${payload.jti}`, '1', remainingSec);
        }
        catch
        {
            // Ignore un access token déjà expiré ou invalide sur POST /auth/logout
        }
    }

    async logout(rawRefresh: string, rawAuthHeader?: string): Promise<void>
    {
        await this.refreshTokensRepo.update(
            { tokenHash: this.sha256(rawRefresh), revokedAt: IsNull() },
            { revokedAt: new Date() },
        );
        await this.revokeAccessToken(rawAuthHeader);
    }

    async logoutAll(userId: string): Promise<void>
    {
        await this.refreshTokensRepo.update(
            { userId, revokedAt: IsNull() },
            { revokedAt: new Date() },
        );
        await this.revokeAllAccessTokens(userId);
    }
}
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
                return { status: 'reused' as const, familyId: existing.familyId };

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
            // Exécuté hors transaction rollbackée pour garantir la révocation effective en BDD
            this.logger.warn(`Refresh reuse detected for family ${outcome.familyId}`);
            await this.refreshTokensRepo.update(
                { familyId: outcome.familyId, revokedAt: IsNull() },
                { revokedAt: new Date() },
            );
            throw new UnauthorizedException('Session compromised, please log in again');
        }

        const accessToken = await this.jwtService.signAsync({
            sub: outcome.user.id,
            email: outcome.user.email,
            jti: randomUUID(),
        });

        return {
            accessToken,
            refreshToken: newRawRefresh,
            tokenType: 'Bearer',
            expiresIn: this.config.jwtAccessTtlSeconds,
        };
    }

    async logout(rawRefresh: string): Promise<void>
    {
        await this.refreshTokensRepo.update(
            { tokenHash: this.sha256(rawRefresh), revokedAt: IsNull() },
            { revokedAt: new Date() },
        );
    }

    async logoutAll(userId: string): Promise<void>
    {
        await this.refreshTokensRepo.update(
            { userId, revokedAt: IsNull() },
            { revokedAt: new Date() },
        );
    }
}
/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   jwt-auth.guard.ts                                  :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: adnen <adnen@student.42.fr>                +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/06 03:56:21 by adnen             #+#    #+#             */
/*   Updated: 2026/12/14 04:20:00 by adnen            ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import {
    type CanActivate,
    type ExecutionContext,
    Injectable,
    ServiceUnavailableException,
    UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import type { Request } from 'express';
import { type AuthUser } from '../../common/decorators/current-user.decorator.js';
import { IS_PUBLIC_KEY } from '../../common/decorators/public.decorator.js';
import { RedisService } from '../../redis/redis.service.js';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Contenu (payload) signé à l'intérieur de notre Access JWT
interface JwtPayload
{
    sub: string;
    email: string;
    jti: string;
    iat?: number;
    iatMs?: number;
}

@Injectable()
export class JwtAuthGuard implements CanActivate
{
    constructor(
        private readonly jwtService: JwtService,
        private readonly reflector: Reflector,
        private readonly redisService: RedisService,
    ) {}

    private async isRevoked(payload: JwtPayload): Promise<boolean>
    {
        const [revokedJti, revokedAfterRaw] = await Promise.all([
            this.redisService.get(`auth:revoked_jti:${payload.jti}`),
            this.redisService.get(`auth:revoked_after:${payload.sub}`),
        ]);
        if (revokedJti)
            return true;
        if (!revokedAfterRaw)
            return false;

        const revokedAfterMs = Number(revokedAfterRaw);
        if (!Number.isFinite(revokedAfterMs))
            return false;

        let issuedMs = (payload.iat ?? 0) * 1000;
        if (typeof payload.iatMs === 'number' && Number.isFinite(payload.iatMs))
            issuedMs = payload.iatMs;
        return issuedMs <= revokedAfterMs;
    }

    async canActivate(context: ExecutionContext): Promise<boolean>
    {
        // 1. Si la méthode ou le contrôleur porte @Public(), on laisse passer sans JWT
        const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
            context.getHandler(),
            context.getClass(),
        ]);
        if (isPublic)
            return true;

        // 2. Sinon (Deny-by-default), un header "Authorization: Bearer <jwt>" valide est obligatoire
        const request = context.switchToHttp().getRequest<Request & { user?: AuthUser }>();
        const authHeader = request.headers.authorization;
        if (!authHeader || !authHeader.startsWith('Bearer '))
            throw new UnauthorizedException('Missing bearer token');

        const token = authHeader.slice(7);
        let payload: JwtPayload;
        try
        {
            payload = await this.jwtService.verifyAsync<JwtPayload>(token, {
                algorithms: ['HS256'],
            });
        }
        catch
        {
            throw new UnauthorizedException('Invalid or expired access token');
        }

        if (
            typeof payload.sub !== 'string'
            || !UUID_RE.test(payload.sub)
            || typeof payload.jti !== 'string'
            || payload.jti.length === 0
        )
            throw new UnauthorizedException('Invalid or expired access token');

        let revoked: boolean;
        try
        {
            revoked = await this.isRevoked(payload);
        }
        catch
        {
            throw new ServiceUnavailableException('Authentication service temporarily unavailable');
        }
        if (revoked)
            throw new UnauthorizedException('Access token has been revoked');

        request.user = { id: payload.sub, email: payload.email, jti: payload.jti };
        return true;
    }
}

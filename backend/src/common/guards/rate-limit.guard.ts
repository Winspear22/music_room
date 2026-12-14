/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   rate-limit.guard.ts                                :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: adnen <adnen@student.42.fr>                +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/07 05:20:00 by adnen             #+#    #+#             */
/*   Updated: 2026/12/14 04:30:00 by adnen            ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import {
    type CanActivate,
    type ExecutionContext,
    HttpException,
    HttpStatus,
    Injectable,
    ServiceUnavailableException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request, Response } from 'express';
import { createHash } from 'node:crypto';
import { type AuthUser } from '../../common/decorators/current-user.decorator.js';
import { RedisService } from '../../redis/redis.service.js';

export const RATE_LIMIT_KEY = 'rateLimit';

export interface RateLimitOptions
{
    limit: number;
    windowSeconds: number;
}

const EMAIL_SCOPED_HANDLERS = new Set(['login', 'forgotPassword', 'resendVerification']);

type RequestWithAuth = Request & { user?: AuthUser; body?: Record<string, unknown> };

// Fenêtre fixe atomique Redis par userId (authentifié) ou IP (+ bucket email sur login/forgot/resend)
@Injectable()
export class RateLimitGuard implements CanActivate
{
    constructor(
        private readonly reflector: Reflector,
        private readonly redisService: RedisService,
    ) {}

    private async hitOrThrow(key: string, options: RateLimitOptions, response: Response): Promise<void>
    {
        let hits: number;
        try
        {
            hits = await this.redisService.incrWithExpiry(key, options.windowSeconds * 1000);
        }
        catch
        {
            throw new ServiceUnavailableException('Rate limiting service temporarily unavailable');
        }
        if (hits > options.limit)
        {
            response.setHeader('Retry-After', String(options.windowSeconds));
            throw new HttpException('Too many requests, please try again later', HttpStatus.TOO_MANY_REQUESTS);
        }
    }

    async canActivate(context: ExecutionContext): Promise<boolean>
    {
        const options = this.reflector.get<RateLimitOptions | undefined>(RATE_LIMIT_KEY, context.getHandler());
        if (!options)
            return true;

        const http = context.switchToHttp();
        const request = http.getRequest<RequestWithAuth>();
        const response = http.getResponse<Response>();
        const handlerName = context.getHandler().name;
        const route = `${context.getClass().name}:${handlerName}`;

        let actorKey = `ip:${request.ip ?? 'unknown'}`;
        if (request.user?.id)
            actorKey = `user:${request.user.id}`;

        await this.hitOrThrow(`ratelimit:${route}:${actorKey}`, options, response);

        // Second bucket par email (hashé SHA-256) contre le credential stuffing distribué / spam email
        if (!request.user?.id && EMAIL_SCOPED_HANDLERS.has(handlerName))
        {
            const rawEmail = request.body?.email;
            if (typeof rawEmail === 'string' && rawEmail.trim().length > 0)
            {
                const emailHash = createHash('sha256')
                    .update(rawEmail.trim().toLowerCase())
                    .digest('hex')
                    .slice(0, 32);
                await this.hitOrThrow(`ratelimit:${route}:email:${emailHash}`, options, response);
            }
        }
        return true;
    }
}

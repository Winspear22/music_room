/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   rate-limit.guard.ts                                :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: adnen <adnen@student.42.fr>                +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/07 05:20:00 by adnen             #+#    #+#             */
/*   Updated: 2026/12/07 05:20:00 by adnen            ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import {
    type CanActivate,
    type ExecutionContext,
    HttpException,
    HttpStatus,
    Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { RedisService } from '../../redis/redis.service.js';

export const RATE_LIMIT_KEY = 'rateLimit';

export interface RateLimitOptions
{
    limit: number;
    windowSeconds: number;
}

// Fenêtre fixe par IP et par route : INCR + expiration au 1er hit
@Injectable()
export class RateLimitGuard implements CanActivate
{
    constructor(
        private readonly reflector: Reflector,
        private readonly redisService: RedisService,
    ) {}

    async canActivate(context: ExecutionContext): Promise<boolean>
    {
        const options = this.reflector.get<RateLimitOptions | undefined>(RATE_LIMIT_KEY, context.getHandler());
        if (!options)
            return true;

        const request = context.switchToHttp().getRequest<Request>();
        const route = `${context.getClass().name}:${context.getHandler().name}`;
        const key = `ratelimit:${route}:${request.ip ?? 'unknown'}`;

        const hits = await this.redisService.incrWithExpiry(key, options.windowSeconds * 1000);
        if (hits > options.limit)
            throw new HttpException('Too many requests, please try again later', HttpStatus.TOO_MANY_REQUESTS);
        return true;
    }
}

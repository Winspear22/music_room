/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   rate-limit.decorator.ts                            :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: adnen <adnen@student.42.fr>                +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/07 05:20:00 by adnen             #+#    #+#             */
/*   Updated: 2026/12/07 05:20:00 by adnen            ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import { applyDecorators, SetMetadata, UseGuards } from '@nestjs/common';
import { RATE_LIMIT_KEY, RateLimitGuard, type RateLimitOptions } from '../guards/rate-limit.guard.js';

// Ex: @RateLimit(30, 60) -> 30 requêtes max par minute et par IP sur cette route (compteur Redis)
export function RateLimit(limit: number, windowSeconds: number): MethodDecorator
{
    return applyDecorators(
        SetMetadata(RATE_LIMIT_KEY, { limit, windowSeconds } satisfies RateLimitOptions),
        UseGuards(RateLimitGuard),
    ) as MethodDecorator;
}

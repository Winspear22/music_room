/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   health.controller.ts                               :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: adnen <adnen@student.42.fr>                +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/01 03:28:13 by adnen             #+#    #+#             */
/*   Updated: 2026/12/07 04:07:15 by adnen            ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import { Controller, Get, HttpStatus, Res } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { DataSource } from 'typeorm';
import { RedisService } from '../redis/redis.service.js';
import { Public } from '../common/decorators/public.decorator.js';
import { RateLimit } from '../common/decorators/rate-limit.decorator.js';



// NE T'EMMERDE PAS A COMPRENDRE CA, C'EST JUSTE POUR FAIRE DU HEALTH CHECK DES CONTENEURS ET DES SERVICES

@Public()
@ApiTags('Health')
@Controller('health')
export class HealthController {
  constructor(
    private readonly dataSource: DataSource,
    private readonly redisService: RedisService,
  ) {}

  @Get()
  @RateLimit(60, 60)
  @ApiOperation({ summary: 'Check PostgreSQL and Redis connectivity' })
  @ApiResponse({ status: 200, description: 'All dependencies are healthy' })
  @ApiResponse({ status: 503, description: 'One or more dependencies are down' })
  async check(@Res({ passthrough: true }) res: Response) {
    let postgres: 'up' | 'down' = 'down';
    let redis: 'up' | 'down' = 'down';

    try {
      await this.dataSource.query('SELECT 1');
      postgres = 'up';
    } catch {
      postgres = 'down';
    }

    try {
      const pong = await this.redisService.ping();
      if (pong === 'PONG') {
        redis = 'up';
      }
    } catch {
      redis = 'down';
    }

    const healthy = postgres === 'up' && redis === 'up';
    res.status(healthy ? HttpStatus.OK : HttpStatus.SERVICE_UNAVAILABLE);

    return {
      status: healthy ? 'ok' : 'error',
      postgres,
      redis,
    };
  }
}
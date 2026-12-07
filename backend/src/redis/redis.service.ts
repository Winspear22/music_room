/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   redis.service.ts                                   :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: adnen <adnen@student.42.fr>                +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/01 02:35:09 by adnen             #+#    #+#             */
/*   Updated: 2026/12/01 03:23:45 by adnen            ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import { Inject, Injectable, Logger, type OnModuleDestroy } from '@nestjs/common';
import { type ConfigType } from '@nestjs/config';
import { Redis } from 'ioredis';
import redisConfig from '../config/redis.config.js';

@Injectable()
export class RedisService implements OnModuleDestroy
{
    private readonly logger = new Logger(RedisService.name);
    private readonly client: Redis;

    constructor(@Inject(redisConfig.KEY) config: ConfigType<typeof redisConfig>)
    {
        this.client = new Redis({
            host: config.host,
            port: config.port,
            password: config.password,
            maxRetriesPerRequest: 2,
        });
        this.client.on('error', (err: Error) => { this.logger.error(`Redis error: ${err.message}`); });
    }

    async onModuleDestroy(): Promise<void>
    {
        this.logger.log('Disconnecting from Redis...');
        await this.client.quit();
    }

    ping(): Promise<string>
    {
        return this.client.ping();
    }

    get(key: string): Promise<string | null>
    {
        return this.client.get(key);
    }
    
    async set(key: string, value: string, ttlSeconds?: number): Promise<void>
    {
        if (ttlSeconds !== undefined)
        {
            await this.client.set(key, value, 'EX', ttlSeconds);
            return;
        }
        await this.client.set(key, value);
    }
    
    getdel(key: string): Promise<string | null>
    {
        return this.client.getdel(key);
    }
    
    del(key: string): Promise<number>
    {
        return this.client.del(key);
    }
    
    incr(key: string): Promise<number>
    {
        return this.client.incr(key);
    }
    
    pexpire(key: string, ttlMs: number): Promise<number>
    {
        return this.client.pexpire(key, ttlMs);
    }

    async incrWithExpiry(key: string, ttlMs: number): Promise<number>
    {
        const script = 'local c = redis.call("INCR", KEYS[1]); if c == 1 then redis.call("PEXPIRE", KEYS[1], ARGV[1]); end; return c;';
        return Number(await this.client.eval(script, 1, key, ttlMs));
    }
}
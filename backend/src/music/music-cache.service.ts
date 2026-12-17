import { Injectable, Logger } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { RedisService } from '../redis/redis.service.js';

// Cache Redis JSON, tolérant aux pannes : une erreur Redis = cache manqué, jamais une erreur utilisateur.
// Seules des métadonnées de catalogue sont mises en cache (jamais d'audio ni de jeton).
@Injectable()
export class MusicCacheService
{
    private readonly logger = new Logger(MusicCacheService.name);
    static readonly PREFIX = 'music:v1';

    constructor(private readonly redis: RedisService) {}

    static key(...parts: (string | number)[]): string
    {
        return [MusicCacheService.PREFIX, ...parts.map(String)].join(':');
    }

    // Clé déterministe et bornée pour une recherche (la requête utilisateur est hachée)
    static searchKey(provider: string, type: string, params: Record<string, string | number>): string
    {
        const canonical = JSON.stringify(Object.keys(params).sort().map((k) => [k, params[k]]));
        const digest = createHash('sha256').update(canonical).digest('hex').slice(0, 40);
        return MusicCacheService.key(provider, 'search', type, digest);
    }

    // isFresh : permet d'ignorer une entrée devenue inutilisable (ex : URL d'extrait expirée)
    async getOrLoad<T>(key: string, ttlSeconds: number, loader: () => Promise<T>, isFresh?: (value: T) => boolean): Promise<T>
    {
        if (ttlSeconds > 0)
        {
            const cached = await this.read<T>(key);
            if (cached !== undefined && (!isFresh || isFresh(cached)))
                return cached;
        }
        const value = await loader();
        if (ttlSeconds > 0)
            await this.write(key, value, ttlSeconds);
        return value;
    }

    private async read<T>(key: string): Promise<T | undefined>
    {
        try
        {
            const raw = await this.redis.get(key);
            return raw === null ? undefined : (JSON.parse(raw) as T);
        }
        catch
        {
            this.logger.warn('Music cache read failed, falling back to provider');
            return undefined;
        }
    }

    private async write(key: string, value: unknown, ttlSeconds: number): Promise<void>
    {
        try
        {
            await this.redis.set(key, JSON.stringify(value), ttlSeconds);
        }
        catch
        {
            this.logger.warn('Music cache write failed');
        }
    }
}

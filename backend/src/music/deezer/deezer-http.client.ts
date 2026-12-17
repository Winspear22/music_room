import { Inject, Injectable, Logger } from '@nestjs/common';
import { type ConfigType } from '@nestjs/config';
import musicConfig from '../../config/music.config.js';
import { RedisService } from '../../redis/redis.service.js';
import { MusicProviderError } from '../music-provider.errors.js';
import { DEEZER_API_ORIGIN, DEEZER_ERROR_CODES } from './deezer.constants.js';

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;
export const DEEZER_FETCH = Symbol('DEEZER_FETCH');

type QueryValue = string | number;

// Chemins autorisés : uniquement les ressources de catalogue publiques utilisées par Music Room
const ALLOWED_PATH = /^\/(search\/(track|artist|album)|track\/\d+|artist\/\d+|album\/\d+)$/;

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

// Client HTTP bas niveau : timeout, retries bornés, quota sortant Redis, détection des erreurs Deezer
@Injectable()
export class DeezerHttpClient
{
    private readonly logger = new Logger(DeezerHttpClient.name);

    constructor(
        @Inject(musicConfig.KEY) private readonly config: ConfigType<typeof musicConfig>,
        private readonly redis: RedisService,
        @Inject(DEEZER_FETCH) private readonly fetchFn: FetchLike,
    ) {}

    buildUrl(path: string, query: Record<string, QueryValue> = {}): URL
    {
        if (!ALLOWED_PATH.test(path))
            throw new MusicProviderError('deezer', 'bad_request', 'Refused outbound Deezer path');
        const url = new URL(path, DEEZER_API_ORIGIN);
        for (const [key, value] of Object.entries(query))
            url.searchParams.set(key, String(value));
        // Défense en profondeur : l'origine ne peut pas avoir changé
        if (url.origin !== DEEZER_API_ORIGIN)
            throw new MusicProviderError('deezer', 'bad_request', 'Refused outbound Deezer host');
        return url;
    }

    async get(path: string, query: Record<string, QueryValue> = {}): Promise<unknown>
    {
        const url = this.buildUrl(path, query);
        const { maxRetries, retryBaseDelayMs } = this.config.deezer;
        let lastError: MusicProviderError | undefined;

        for (let attempt = 0; attempt <= maxRetries; attempt++)
        {
            if (attempt > 0)
                await sleep(retryBaseDelayMs * 2 ** (attempt - 1));
            try
            {
                await this.consumeOutboundQuota();
                return await this.once(url);
            }
            catch (err)
            {
                lastError = err instanceof MusicProviderError
                    ? err
                    : new MusicProviderError('deezer', 'unavailable', 'Unexpected Deezer client failure', true);
                if (!lastError.retryable)
                    throw lastError;
                this.logger.warn(`Deezer ${url.pathname} failed (${lastError.kind}), attempt ${attempt + 1}/${maxRetries + 1}`);
            }
        }
        throw lastError ?? new MusicProviderError('deezer', 'unavailable', 'Deezer unavailable', true);
    }

    // Quota sortant partagé (Redis) : on reste sous la limite Deezer au lieu de se faire bloquer.
    // Si Redis est indisponible, on laisse passer (fail-open) : le quota Deezer reste la protection finale.
    private async consumeOutboundQuota(): Promise<void>
    {
        const { outboundLimit, outboundWindowSeconds } = this.config.deezer;
        let hits: number;
        try
        {
            hits = await this.redis.incrWithExpiry('music:deezer:outbound', outboundWindowSeconds * 1000);
        }
        catch
        {
            return;
        }
        if (hits > outboundLimit)
            throw new MusicProviderError('deezer', 'rate_limited', 'Outbound Deezer quota reached', false);
    }

    private async once(url: URL): Promise<unknown>
    {
        let response: Response;
        try
        {
            response = await this.fetchFn(url.toString(), {
                method: 'GET',
                headers: { Accept: 'application/json' },
                redirect: 'error', // pas de redirection suivie (anti-SSRF)
                signal: AbortSignal.timeout(this.config.deezer.timeoutMs),
            });
        }
        catch (err)
        {
            const name = (err as { name?: string })?.name;
            if (name === 'TimeoutError' || name === 'AbortError')
                throw new MusicProviderError('deezer', 'timeout', 'Deezer request timed out', true);
            throw new MusicProviderError('deezer', 'unavailable', 'Deezer network error', true);
        }

        if (response.status === 429)
            throw new MusicProviderError('deezer', 'rate_limited', 'Deezer rate limit', true);
        if (response.status >= 500)
            throw new MusicProviderError('deezer', 'unavailable', `Deezer HTTP ${response.status}`, true);
        if (response.status === 404)
            throw new MusicProviderError('deezer', 'not_found', 'Deezer resource not found');
        if (!response.ok)
            throw new MusicProviderError('deezer', 'bad_request', `Deezer HTTP ${response.status}`);

        let body: unknown;
        try
        {
            body = await response.json();
        }
        catch
        {
            throw new MusicProviderError('deezer', 'invalid_response', 'Deezer returned non-JSON content');
        }
        this.throwIfDeezerError(body);
        return body;
    }

    // Deezer renvoie ses erreurs en HTTP 200 avec { error: { type, message, code } }
    private throwIfDeezerError(body: unknown): void
    {
        if (typeof body !== 'object' || body === null || !('error' in body))
            return;
        const raw = (body as { error: unknown }).error;
        const code = typeof raw === 'object' && raw !== null ? Number((raw as { code?: unknown }).code) : NaN;
        switch (code)
        {
            case DEEZER_ERROR_CODES.QUOTA:
                throw new MusicProviderError('deezer', 'rate_limited', 'Deezer quota exceeded', true);
            case DEEZER_ERROR_CODES.SERVICE_BUSY:
                throw new MusicProviderError('deezer', 'unavailable', 'Deezer service busy', true);
            case DEEZER_ERROR_CODES.DATA_NOT_FOUND:
                throw new MusicProviderError('deezer', 'not_found', 'Deezer resource not found');
            case DEEZER_ERROR_CODES.PARAMETER:
            case DEEZER_ERROR_CODES.PARAMETER_MISSING:
            case DEEZER_ERROR_CODES.QUERY_INVALID:
            case DEEZER_ERROR_CODES.ITEMS_LIMIT_EXCEEDED:
                throw new MusicProviderError('deezer', 'bad_request', 'Deezer rejected the request parameters');
            case DEEZER_ERROR_CODES.PERMISSION:
            case DEEZER_ERROR_CODES.TOKEN_INVALID:
            case DEEZER_ERROR_CODES.INDIVIDUAL_ACCOUNT_NOT_ALLOWED:
                throw new MusicProviderError('deezer', 'unsupported', 'Deezer refused access to this resource');
            default:
                throw new MusicProviderError('deezer', 'unavailable', 'Unknown Deezer error', false);
        }
    }
}

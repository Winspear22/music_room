import { registerAs } from '@nestjs/config';

export default registerAs('music', () => ({
    deezer: {
        // Délai max d'une requête sortante vers api.deezer.com
        timeoutMs: Number(process.env.DEEZER_TIMEOUT_MS ?? 4000),
        // Nombre de nouvelles tentatives après un échec transitoire (0 = aucune)
        maxRetries: Number(process.env.DEEZER_MAX_RETRIES ?? 2),
        retryBaseDelayMs: Number(process.env.DEEZER_RETRY_BASE_DELAY_MS ?? 200),
        // Quota sortant partagé par toutes les instances (Deezer documente 50 requêtes / 5 s)
        outboundLimit: Number(process.env.DEEZER_OUTBOUND_LIMIT ?? 40),
        outboundWindowSeconds: Number(process.env.DEEZER_OUTBOUND_WINDOW_SECONDS ?? 5),
    },
    cache: {
        searchTtlSeconds: Number(process.env.MUSIC_SEARCH_CACHE_TTL_SECONDS ?? 300),
        metadataTtlSeconds: Number(process.env.MUSIC_METADATA_CACHE_TTL_SECONDS ?? 3600),
    },
}));

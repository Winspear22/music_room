// Seul hôte sortant autorisé pour le catalogue Deezer (anti-SSRF : pas d'URL configurable par l'utilisateur)
export const DEEZER_API_ORIGIN = 'https://api.deezer.com';

// Hôtes acceptés pour les URLs renvoyées au client (liens, pochettes, extraits)
export const DEEZER_ALLOWED_MEDIA_HOSTS: readonly RegExp[] = [
    /^(www\.)?deezer\.com$/,
    /^[a-z0-9-]+\.dzcdn\.net$/,
];

// Les identifiants Deezer sont des entiers positifs
export const DEEZER_ID_PATTERN = /^[1-9]\d{0,19}$/;

// Codes d'erreur documentés par l'API Deezer (champ error.code dans un corps HTTP 200)
export const DEEZER_ERROR_CODES = {
    QUOTA: 4,
    ITEMS_LIMIT_EXCEEDED: 100,
    PERMISSION: 200,
    TOKEN_INVALID: 300,
    PARAMETER: 500,
    PARAMETER_MISSING: 501,
    QUERY_INVALID: 600,
    SERVICE_BUSY: 700,
    DATA_NOT_FOUND: 800,
    INDIVIDUAL_ACCOUNT_NOT_ALLOWED: 901,
} as const;

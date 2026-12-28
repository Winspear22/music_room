/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   client.ts                                          :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: adnen <adnen@student.42.fr>                +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/08 02:50:46 by adnen             #+#    #+#             */
/*   Updated: 2026/12/08 04:22:00 by adnen            ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import * as Device from 'expo-device';
import { Platform } from 'react-native';

const FALLBACK_API_URL = 'http://localhost:3000/api/v1';
const APP_VERSION = '1.0.0';
const REQUEST_TIMEOUT_MS = 15_000;

function resolveDefaultApiUrl(): string
{
    const raw = process.env.EXPO_PUBLIC_API_URL?.trim().replace(/\/+$/, '') ?? '';
    if (raw && isHttpUrl(raw))
        return raw;
    return FALLBACK_API_URL;
}

export const DEFAULT_API_URL = resolveDefaultApiUrl();

function isNgrokUrl(url: string): boolean
{
    try
    {
        const host = new URL(url).hostname.toLowerCase();
        return host.endsWith('.ngrok-free.app')
            || host.endsWith('.ngrok-free.dev')
            || host.endsWith('.ngrok.io')
            || host.endsWith('.ngrok.app');
    }
    catch
    {
        return false;
    }
}

// Construit un nom d'appareil lisible pour les logs V.6 (ex: "samsung SM-S918B", "Apple iPhone 15")
function resolveDeviceLabel(): string
{
    try
    {
        const brand = Device.brand?.trim() ?? '';
        const model = Device.modelName?.trim() ?? '';
        if (brand && model)
        {
            if (model.toLowerCase().startsWith(brand.toLowerCase()))
                return model;
            return `${brand} ${model}`;
        }
        if (model)
            return model;
        const osName = Device.osName?.trim() ?? '';
        const osVersion = Device.osVersion?.trim() ?? '';
        if (osName && osVersion)
            return `${osName} ${osVersion}`;
        if (osName)
            return osName;
    }
    catch
    {
        // Fallback silencieux si les infos natives ne sont pas disponibles
    }
    return `${Platform.OS}-${String(Platform.Version)}`;
}

function sanitizeHeaderAscii(raw: string): string
{
    const cleaned = Array.from(raw.trim())
        .filter((ch) =>
        {
            const code = ch.charCodeAt(0);
            return code >= 32 && code <= 126;
        })
        .slice(0, 64)
        .join('');
    if (!cleaned)
        return `${Platform.OS}-${String(Platform.Version)}`;
    return cleaned;
}

const DEVICE_LABEL = sanitizeHeaderAscii(resolveDeviceLabel());

export class ApiError extends Error
{
    readonly status: number;

    constructor(status: number, message: string)
    {
        super(message);
        this.status = status;
    }
}

export interface RequestOptions
{
    method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
    body?: unknown;
    accessToken?: string;
}

export interface TokenPair
{
    accessToken: string;
    refreshToken: string;
}

export function isValidTokenPair(raw: unknown): raw is TokenPair
{
    if (!raw || typeof raw !== 'object')
        return false;
    const candidate = raw as { accessToken?: unknown; refreshToken?: unknown };
    return (
        typeof candidate.accessToken === 'string'
        && candidate.accessToken.trim().length > 0
        && typeof candidate.refreshToken === 'string'
        && candidate.refreshToken.trim().length > 0
    );
}

// Bloque javascript:, data:, file://... (anti DOM XSS / open redirect via V.5 ou avatarUrl)
export function isHttpUrl(raw: string): boolean
{
    try
    {
        const parsed = new URL(raw.trim());
        return parsed.protocol === 'http:' || parsed.protocol === 'https:';
    }
    catch
    {
        return false;
    }
}

export function normalizeBaseUrl(raw: string): string
{
    const trimmed = raw.trim().replace(/\/+$/, '');
    if (!isHttpUrl(trimmed))
        throw new Error('URL du serveur invalide (doit commencer par http:// ou https://).');
    return trimmed;
}

// Extrait ?token=... depuis un lien Mailpit complet ou retourne le code brut (safe face aux % malformés)
export function extractQueryToken(raw: string): string
{
    const trimmed = raw.trim();
    const match = /[?&]token=([^&#]+)/.exec(trimmed);
    if (!match)
        return trimmed;
    try
    {
        return decodeURIComponent(match[1]);
    }
    catch
    {
        return match[1];
    }
}

function extractMessage(payload: unknown, fallback: string): string
{
    if (!payload || typeof payload !== 'object')
        return fallback;
    const msg = (payload as { message?: unknown }).message;
    if (typeof msg === 'string')
        return msg;
    if (Array.isArray(msg))
    {
        const lines = msg.filter((item): item is string => typeof item === 'string' && item.trim().length > 0);
        if (lines.length > 0)
            return lines.join('\n');
    }
    return fallback;
}

export async function apiRequest<T>(
    baseUrl: string,
    path: string,
    options: RequestOptions = {},
): Promise<T>
{
    const cleanBase = normalizeBaseUrl(baseUrl);
    const headers: Record<string, string> = {
        'X-App-Platform': Platform.OS,
        'X-App-Device': DEVICE_LABEL,
        'X-App-Version': APP_VERSION,
    };
    if (isNgrokUrl(cleanBase))
        headers['ngrok-skip-browser-warning'] = 'true';

    let rawBody: string | undefined;
    if (options.body !== undefined)
    {
        headers['Content-Type'] = 'application/json';
        rawBody = JSON.stringify(options.body);
    }
    if (options.accessToken)
        headers.Authorization = `Bearer ${options.accessToken}`;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    let res: Response;
    let text = '';
    try
    {
        res = await fetch(`${cleanBase}${path}`, {
            method: options.method ?? 'GET',
            headers,
            body: rawBody,
            signal: controller.signal,
        });
        if (res.status !== 204)
            text = await res.text();
    }
    catch (err)
    {
        if (err instanceof Error && err.name === 'AbortError')
            throw new Error('Délai dépassé : le serveur ne répond pas.');
        throw new Error('Connexion au serveur impossible. Vérifie ta connexion réseau ou l\'adresse de l\'API.');
    }
    finally
    {
        clearTimeout(timer);
    }

    if (res.status === 204)
        return undefined as T;

    let payload: unknown = null;
    let jsonValid = true;
    try
    {
        if (text)
            payload = JSON.parse(text);
    }
    catch
    {
        payload = null;
        jsonValid = false;
    }

    if (!res.ok)
    {
        if (res.status === 429)
            throw new ApiError(429, 'Trop de tentatives. Patiente quelques secondes avant de réessayer.');
        throw new ApiError(res.status, extractMessage(payload, `Erreur HTTP ${res.status}`));
    }

    if (text && !jsonValid)
        throw new Error('Réponse inattendue du serveur (format non JSON). Vérifie l\'adresse de l\'API.');

    return payload as T;
}

// Verrou anti-course : empêche 2 requêtes parallèles de faire tourner le même refreshToken
// Clé = baseUrl + refreshToken pour éviter toute fuite lors d'un changement de serveur
let inFlightRefresh: { key: string; promise: Promise<TokenPair> } | null = null;

export function clearInFlightRefresh(): void
{
    inFlightRefresh = null;
}

async function refreshSessionOnce(
    baseUrl: string,
    refreshToken: string,
    onTokensRefreshed: (next: TokenPair) => Promise<void>,
): Promise<TokenPair>
{
    const cleanBase = normalizeBaseUrl(baseUrl);
    const key = `${cleanBase}::${refreshToken}`;
    if (inFlightRefresh && inFlightRefresh.key === key)
        return inFlightRefresh.promise;

    const promise = (async () =>
    {
        const refreshed = await apiRequest<unknown>(cleanBase, '/auth/refresh', {
            method: 'POST',
            body: { refreshToken },
        });
        if (!isValidTokenPair(refreshed))
            throw new ApiError(401, 'Réponse de rafraîchissement invalide.');
        const nextPair: TokenPair = {
            accessToken: refreshed.accessToken,
            refreshToken: refreshed.refreshToken,
        };
        await onTokensRefreshed(nextPair);
        return nextPair;
    })();

    inFlightRefresh = { key, promise };
    try
    {
        return await promise;
    }
    finally
    {
        if (inFlightRefresh && inFlightRefresh.promise === promise)
            inFlightRefresh = null;
    }
}

export interface AuthRequestOptions extends Omit<RequestOptions, 'accessToken'>
{
    skipRefreshOn401?: (err: ApiError) => boolean;
}

export async function authRequest<T>(
    baseUrl: string,
    path: string,
    tokens: TokenPair,
    onTokensRefreshed: (next: TokenPair) => Promise<void>,
    options: AuthRequestOptions = {},
): Promise<T>
{
    const { skipRefreshOn401, ...reqOpts } = options;
    try
    {
        return await apiRequest<T>(baseUrl, path, {
            ...reqOpts,
            accessToken: tokens.accessToken,
        });
    }
    catch (err)
    {
        if (!(err instanceof ApiError) || err.status !== 401)
            throw err;
        if (skipRefreshOn401 && skipRefreshOn401(err))
            throw err;

        const nextPair = await refreshSessionOnce(baseUrl, tokens.refreshToken, onTokensRefreshed);
        return apiRequest<T>(baseUrl, path, {
            ...reqOpts,
            accessToken: nextPair.accessToken,
        });
    }
}

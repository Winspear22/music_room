/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   oauth.utils.ts                                     :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: adnen <adnen@student.42.fr>                +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/07 05:20:00 by adnen             #+#    #+#             */
/*   Updated: 2026/12/07 05:20:00 by adnen            ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import { HttpException } from '@nestjs/common';
import { createHash, timingSafeEqual } from 'node:crypto';
import { QueryFailedError } from 'typeorm';

export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
// state = randomBytes(24) en hex
export const STATE_RE = /^[a-f0-9]{48}$/;
// otc = randomBytes(32) en hex
export const OTC_RE = /^[a-f0-9]{64}$/;
// PKCE S256 : BASE64URL(SHA256(verifier)) sans padding = 43 caractères
export const CODE_CHALLENGE_RE = /^[A-Za-z0-9_-]{43}$/;
// RFC 7636 : 43 à 128 caractères [A-Z a-z 0-9 - . _ ~]
export const CODE_VERIFIER_RE = /^[A-Za-z0-9._~-]{43,128}$/;

const ERROR_CODES: Record<number, string> = {
    400: 'bad_request',
    401: 'unauthorized',
    403: 'forbidden',
    404: 'not_found',
    409: 'conflict',
    503: 'unavailable',
};

export function normalizeEmail(email: string | null): string | null
{
    return email?.trim().toLowerCase() || null;
}

export function truncate(value: string | null, max: number): string | null
{
    if (value === null)
        return null;
    return Array.from(value).slice(0, max).join('');
}

// Seuls http(s) sont acceptés (bloque javascript:, data:, file:...)
export function sanitizeAvatarUrl(url: string | null): string | null
{
    if (!url)
        return null;
    try
    {
        const parsed = new URL(url);
        if (parsed.protocol === 'https:' || parsed.protocol === 'http:')
            return url;
        return null;
    }
    catch
    {
        return null;
    }
}

// Lit un JSON stocké dans Redis : null si corrompu ou si ce n'est pas un objet
export function parseJsonObject<T>(raw: string): T | null
{
    try
    {
        const parsed: unknown = JSON.parse(raw);
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed))
            return null;
        return parsed as T;
    }
    catch
    {
        return null;
    }
}

// PKCE S256 : seul le client qui a généré le code_verifier peut échanger l'OTC
export function verifyPkce(codeVerifier: string, codeChallenge: string): boolean
{
    const computed = Buffer.from(createHash('sha256').update(codeVerifier).digest('base64url'));
    const expected = Buffer.from(codeChallenge);
    if (computed.length !== expected.length)
        return false;
    return timingSafeEqual(computed, expected);
}

export function isUniqueViolation(err: unknown): boolean
{
    if (!(err instanceof QueryFailedError))
        return false;
    const driverError = err.driverError as { code?: string } | undefined;
    return driverError?.code === '23505';
}

// Code d'erreur court renvoyé au frontend / à l'app mobile dans ?error=
export function toOAuthErrorCode(err: unknown): string
{
    if (!(err instanceof HttpException))
        return 'server_error';
    return ERROR_CODES[err.getStatus()] ?? 'server_error';
}

// Valide un deep link mobile fourni par le client (anti open-redirect) :
// - Toujours autorisé : le scheme natif configuré (ex: musicroom://auth/callback)
// - En dev uniquement (allowExpoGo) : URL Expo Go exp(s)://<host>/(+--/)?auth/callback
export function isAllowedMobileRedirectUri(
    raw: string,
    configuredDeepLink: string,
    allowExpoGo: boolean,
): boolean
{
    const candidate = raw.trim();
    if (!candidate || candidate.length > 256)
        return false;
    if (candidate === configuredDeepLink)
        return true;
    if (!allowExpoGo)
        return false;
    try
    {
        const parsed = new URL(candidate);
        if (parsed.protocol !== 'exp:' && parsed.protocol !== 'exps:')
            return false;
        if (!parsed.hostname || parsed.username || parsed.password || parsed.search || parsed.hash)
            return false;
        return parsed.pathname === '/--/auth/callback' || parsed.pathname === '/auth/callback';
    }
    catch
    {
        return false;
    }
}

/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   client.ts                                          :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: adnen <adnen@student.42.fr>                +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/08 02:50:46 by adnen             #+#    #+#             */
/*   Updated: 2026/12/08 03:25:01 by adnen            ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import { Platform } from 'react-native';

export const DEFAULT_API_URL = 'http://localhost:3000/api/v1';
const APP_VERSION = '1.0.0';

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
    method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
    body?: unknown;
    accessToken?: string;
}

function extractMessage(payload: unknown, fallback: string): string
{
    if (!payload || typeof payload !== 'object')
        return fallback;
    const msg = (payload as { message?: unknown }).message;
    if (typeof msg === 'string')
        return msg;
    if (Array.isArray(msg))
        return msg.join('\n');
    return fallback;
}

export async function apiRequest<T>(
    baseUrl: string,
    path: string,
    options: RequestOptions = {},
): Promise<T>
{
    const headers: Record<string, string> = {
        'X-App-Platform': Platform.OS,
        'X-App-Device': `${Platform.OS}-${String(Platform.Version)}`,
        'X-App-Version': APP_VERSION,
    };

    let rawBody: string | undefined;
    if (options.body !== undefined)
    {
        headers['Content-Type'] = 'application/json';
        rawBody = JSON.stringify(options.body);
    }
    if (options.accessToken)
        headers.Authorization = `Bearer ${options.accessToken}`;

    const cleanBase = baseUrl.trim().replace(/\/+$/, '');
    const res = await fetch(`${cleanBase}${path}`, {
        method: options.method ?? 'GET',
        headers,
        body: rawBody,
    });

    if (res.status === 204)
        return undefined as T;

    const text = await res.text();
    let payload: unknown = null;
    try
    {
        if (text)
            payload = JSON.parse(text);
    }
    catch
    {
        payload = null;
    }

    if (!res.ok)
        throw new ApiError(res.status, extractMessage(payload, `Erreur HTTP ${res.status}`));

    return payload as T;
}

export interface TokenPair
{
    accessToken: string;
    refreshToken: string;
}

export async function authRequest<T>(
    baseUrl: string,
    path: string,
    tokens: TokenPair,
    onTokensRefreshed: (next: TokenPair) => Promise<void>,
    options: Omit<RequestOptions, 'accessToken'> = {},
): Promise<T>
{
    try
    {
        return await apiRequest<T>(baseUrl, path, {
            ...options,
            accessToken: tokens.accessToken,
        });
    }
    catch (err)
    {
        if (!(err instanceof ApiError) || err.status !== 401)
            throw err;

        const refreshed = await apiRequest<TokenPair>(baseUrl, '/auth/refresh', {
            method: 'POST',
            body: { refreshToken: tokens.refreshToken },
        });
        const nextPair: TokenPair = {
            accessToken: refreshed.accessToken,
            refreshToken: refreshed.refreshToken,
        };
        await onTokensRefreshed(nextPair);
        return apiRequest<T>(baseUrl, path, {
            ...options,
            accessToken: nextPair.accessToken,
        });
    }
}
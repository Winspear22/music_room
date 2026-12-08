/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   storage.ts                                         :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: adnen <adnen@student.42.fr>                +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/08 03:12:22 by adnen             #+#    #+#             */
/*   Updated: 2026/12/08 04:22:00 by adnen            ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

export interface StoredTokens
{
    accessToken: string;
    refreshToken: string;
}

const ACCESS_KEY = 'mr_access_token';
const REFRESH_KEY = 'mr_refresh_token';
const API_URL_KEY = 'mr_api_url';
const PKCE_KEY = 'mr_pkce_verifier';
const LINK_PROVIDER_KEY = 'mr_oauth_link_provider';

async function setItem(key: string, value: string): Promise<void>
{
    try
    {
        if (Platform.OS === 'web')
        {
            window.localStorage.setItem(key, value);
            return;
        }
        await SecureStore.setItemAsync(key, value);
    }
    catch
    {
        // Ignore proprement SecurityError / quota (ex: navigation privée stricte)
    }
}

async function getItem(key: string): Promise<string | null>
{
    try
    {
        if (Platform.OS === 'web')
            return window.localStorage.getItem(key);
        return await SecureStore.getItemAsync(key);
    }
    catch
    {
        return null;
    }
}

async function removeItem(key: string): Promise<void>
{
    try
    {
        if (Platform.OS === 'web')
        {
            window.localStorage.removeItem(key);
            return;
        }
        await SecureStore.deleteItemAsync(key);
    }
    catch
    {
        // Ignore proprement
    }
}

export async function saveTokens(tokens: StoredTokens): Promise<void>
{
    await setItem(ACCESS_KEY, tokens.accessToken);
    await setItem(REFRESH_KEY, tokens.refreshToken);
}

export async function loadTokens(): Promise<StoredTokens | null>
{
    const accessToken = await getItem(ACCESS_KEY);
    const refreshToken = await getItem(REFRESH_KEY);
    if (!accessToken || !refreshToken)
        return null;
    return { accessToken, refreshToken };
}

export async function clearTokens(): Promise<void>
{
    await removeItem(ACCESS_KEY);
    await removeItem(REFRESH_KEY);
}

export async function saveApiUrl(url: string): Promise<void>
{
    await setItem(API_URL_KEY, url.trim());
}

export async function loadApiUrl(): Promise<string | null>
{
    return getItem(API_URL_KEY);
}

// Stockage temporaire du code_verifier PKCE (sessionStorage = isolé à l'onglet sur Web)
export async function savePkceVerifier(verifier: string): Promise<void>
{
    try
    {
        if (Platform.OS === 'web')
        {
            window.sessionStorage.setItem(PKCE_KEY, verifier);
            return;
        }
        await SecureStore.setItemAsync(PKCE_KEY, verifier);
    }
    catch
    {
        throw new Error('Stockage navigateur indisponible pour PKCE.');
    }
}

export async function consumePkceVerifier(): Promise<string | null>
{
    try
    {
        if (Platform.OS === 'web')
        {
            const val = window.sessionStorage.getItem(PKCE_KEY);
            window.sessionStorage.removeItem(PKCE_KEY);
            return val;
        }
        const val = await SecureStore.getItemAsync(PKCE_KEY);
        await SecureStore.deleteItemAsync(PKCE_KEY);
        return val;
    }
    catch
    {
        return null;
    }
}

export async function savePendingLinkProvider(provider: string): Promise<void>
{
    try
    {
        if (Platform.OS === 'web')
        {
            window.sessionStorage.setItem(LINK_PROVIDER_KEY, provider);
            return;
        }
        await SecureStore.setItemAsync(LINK_PROVIDER_KEY, provider);
    }
    catch
    {
        // Ignore proprement : le provider est purement informatif pour l'UI d'erreur
    }
}

export async function consumePendingLinkProvider(): Promise<'google' | 'facebook' | '42' | null>
{
    try
    {
        let raw: string | null = null;
        if (Platform.OS === 'web')
        {
            raw = window.sessionStorage.getItem(LINK_PROVIDER_KEY);
            window.sessionStorage.removeItem(LINK_PROVIDER_KEY);
        }
        else
        {
            raw = await SecureStore.getItemAsync(LINK_PROVIDER_KEY);
            await SecureStore.deleteItemAsync(LINK_PROVIDER_KEY);
        }
        if (raw === 'google' || raw === 'facebook' || raw === '42')
            return raw;
        return null;
    }
    catch
    {
        return null;
    }
}

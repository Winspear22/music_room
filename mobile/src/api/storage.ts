/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   storage.ts                                         :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: adnen <adnen@student.42.fr>                +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/08 03:12:22 by adnen             #+#    #+#             */
/*   Updated: 2026/12/14 04:40:00 by adnen            ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { isHttpUrl } from './client';

export interface StoredTokens
{
    accessToken: string;
    refreshToken: string;
}

export const ACCESS_KEY = 'mr_access_token';
export const REFRESH_KEY = 'mr_refresh_token';
const API_URL_KEY = 'mr_api_url';
const PKCE_KEY = 'mr_pkce_verifier';
const LINK_PROVIDER_KEY = 'mr_oauth_link_provider';
const LINK_ISSUE_KEY = 'mr_oauth_link_issue';

const NATIVE_STORE_OPTS: SecureStore.SecureStoreOptions = {
    keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
};

async function setItem(key: string, value: string): Promise<void>
{
    try
    {
        if (Platform.OS === 'web')
        {
            window.localStorage.setItem(key, value);
            return;
        }
        await SecureStore.setItemAsync(key, value, NATIVE_STORE_OPTS);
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
        return await SecureStore.getItemAsync(key, NATIVE_STORE_OPTS);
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
        await SecureStore.deleteItemAsync(key, NATIVE_STORE_OPTS);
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

// Synchronise les rotations de tokens et déconnexions entre onglets Web (évite la reuse detection multi-onglets)
export function subscribeWebTokenSync(
    onTokensChanged: (next: StoredTokens | null) => void,
): () => void
{
    if (Platform.OS !== 'web')
        return () => undefined;

    function handleStorage(event: StorageEvent)
    {
        if (event.key !== null && event.key !== ACCESS_KEY && event.key !== REFRESH_KEY)
            return;
        try
        {
            const accessToken = window.localStorage.getItem(ACCESS_KEY);
            const refreshToken = window.localStorage.getItem(REFRESH_KEY);
            if (accessToken && refreshToken)
                onTokensChanged({ accessToken, refreshToken });
            else
                onTokensChanged(null);
        }
        catch
        {
            // Ignore proprement
        }
    }

    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
}

export async function saveApiUrl(url: string): Promise<void>
{
    const trimmed = url.trim().replace(/\/+$/, '');
    if (!trimmed || !isHttpUrl(trimmed))
    {
        await removeItem(API_URL_KEY);
        return;
    }
    await setItem(API_URL_KEY, trimmed);
}

export async function loadApiUrl(): Promise<string | null>
{
    const raw = await getItem(API_URL_KEY);
    if (!raw)
        return null;
    const trimmed = raw.trim().replace(/\/+$/, '');
    if (!trimmed || !isHttpUrl(trimmed))
        return null;
    return trimmed;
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
        await SecureStore.setItemAsync(PKCE_KEY, verifier, NATIVE_STORE_OPTS);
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
        const val = await SecureStore.getItemAsync(PKCE_KEY, NATIVE_STORE_OPTS);
        await SecureStore.deleteItemAsync(PKCE_KEY, NATIVE_STORE_OPTS);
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
        await SecureStore.setItemAsync(LINK_PROVIDER_KEY, provider, NATIVE_STORE_OPTS);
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
            raw = await SecureStore.getItemAsync(LINK_PROVIDER_KEY, NATIVE_STORE_OPTS);
            await SecureStore.deleteItemAsync(LINK_PROVIDER_KEY, NATIVE_STORE_OPTS);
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

export function saveStoredLinkIssue(serialized: string): void
{
    if (Platform.OS !== 'web')
        return;
    try
    {
        window.sessionStorage.setItem(LINK_ISSUE_KEY, serialized);
    }
    catch
    {
        // Ignore proprement
    }
}

export function loadStoredLinkIssue(): string | null
{
    if (Platform.OS !== 'web')
        return null;
    try
    {
        return window.sessionStorage.getItem(LINK_ISSUE_KEY);
    }
    catch
    {
        return null;
    }
}

export function clearStoredLinkIssue(): void
{
    if (Platform.OS !== 'web')
        return;
    try
    {
        window.sessionStorage.removeItem(LINK_ISSUE_KEY);
    }
    catch
    {
        // Ignore proprement
    }
}

export async function clearOAuthPendingState(): Promise<void>
{
    clearStoredLinkIssue();
    try
    {
        if (Platform.OS === 'web')
        {
            window.sessionStorage.removeItem(PKCE_KEY);
            window.sessionStorage.removeItem(LINK_PROVIDER_KEY);
            return;
        }
        await SecureStore.deleteItemAsync(PKCE_KEY, NATIVE_STORE_OPTS);
        await SecureStore.deleteItemAsync(LINK_PROVIDER_KEY, NATIVE_STORE_OPTS);
    }
    catch
    {
        // Ignore proprement
    }
}

// Identifiant de CET appareil enregistré côté serveur (un par compte)
export const saveThisDeviceId = (userId: string, id: string) => setItem(`mr_device_${userId}`, id);
export const loadThisDeviceId = (userId: string) => getItem(`mr_device_${userId}`);
export const clearThisDeviceId = (userId: string) => removeItem(`mr_device_${userId}`);

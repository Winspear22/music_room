/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   oauth.ts                                           :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: adnen <adnen@student.42.fr>                +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/08 03:45:00 by adnen             #+#    #+#             */
/*   Updated: 2026/12/08 03:45:00 by adnen            ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import * as Crypto from 'expo-crypto';
import * as WebBrowser from 'expo-web-browser';
import { Platform } from 'react-native';
import { apiRequest, authRequest, normalizeBaseUrl, type TokenPair } from './client';
import { consumePkceVerifier, savePkceVerifier } from './storage';

export type OAuthProvider = 'google' | 'facebook' | '42';

const MOBILE_REDIRECT_URL = 'musicroom://auth/callback';

// Liste blanche stricte des hôtes OAuth autorisés (bloque open redirect / javascript: via serveur tiers)
const TRUSTED_OAUTH_HOSTS: Record<OAuthProvider, string> = {
    google: 'accounts.google.com',
    facebook: 'www.facebook.com',
    42: 'api.intra.42.fr',
};

function assertTrustedOAuthUrl(rawUrl: string, provider: OAuthProvider): string
{
    let parsed: URL;
    try
    {
        parsed = new URL(rawUrl);
    }
    catch
    {
        throw new Error('URL d autorisation OAuth invalide.');
    }
    if (parsed.protocol !== 'https:' || parsed.hostname !== TRUSTED_OAUTH_HOSTS[provider])
        throw new Error(`Redirection OAuth non fiable refusée pour ${provider}.`);
    return parsed.toString();
}

const ERROR_LABELS: Record<string, string> = {
    access_denied: 'Connexion annulée.',
    conflict: 'Un compte existe déjà avec cet email. Connecte-toi puis lie ce compte depuis ton profil.',
    unauthorized: 'Authentification OAuth refusée ou email non vérifié.',
    unavailable: 'Ce provider OAuth n est pas encore configuré dans .env.',
    bad_request: 'Requête OAuth invalide ou email manquant.',
};

export interface PkcePair
{
    verifier: string;
    challenge: string;
}

// Liste blanche stricte : ne JAMAIS refléter un paramètre ?error= arbitraire (anti phishing / spoofing)
export function formatOAuthError(code: string): string
{
    return ERROR_LABELS[code] ?? 'Erreur lors de l authentification OAuth.';
}

function toBase64Url(base64: string): string
{
    return base64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

// Génère un secret PKCE (64 hex = 256 bits) et son empreinte SHA-256 base64url (43 chars)
export async function createPkcePair(): Promise<PkcePair>
{
    const bytes = await Crypto.getRandomBytesAsync(32);
    const verifier = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
    const digest = await Crypto.digestStringAsync(
        Crypto.CryptoDigestAlgorithm.SHA256,
        verifier,
        { encoding: Crypto.CryptoEncoding.BASE64 },
    );
    return { verifier, challenge: toBase64Url(digest) };
}

function parseCallbackParams(url: string): { mode: string | null; otc: string | null; error: string | null }
{
    const queryIndex = url.indexOf('?');
    if (queryIndex === -1)
        return { mode: null, otc: null, error: null };
    const params = new URLSearchParams(url.slice(queryIndex + 1));
    return {
        mode: params.get('mode'),
        otc: params.get('otc'),
        error: params.get('error'),
    };
}

// Lance la connexion Google / Facebook / 42 (sur web redirige l'onglet et retourne null)
export async function startOAuthLogin(
    apiUrl: string,
    provider: OAuthProvider,
): Promise<TokenPair | null>
{
    const cleanBase = normalizeBaseUrl(apiUrl);
    const pkce = await createPkcePair();

    if (Platform.OS === 'web')
    {
        await savePkceVerifier(pkce.verifier);
        const url = `${cleanBase}/auth/oauth/${provider}?client=web&code_challenge=${encodeURIComponent(pkce.challenge)}`;
        window.location.assign(url);
        return null;
    }

    const authUrl = `${cleanBase}/auth/oauth/${provider}?client=mobile&code_challenge=${encodeURIComponent(pkce.challenge)}`;
    const result = await WebBrowser.openAuthSessionAsync(authUrl, MOBILE_REDIRECT_URL);
    if (result.type !== 'success')
        return null;

    const { otc, error } = parseCallbackParams(result.url);
    if (error)
        throw new Error(formatOAuthError(error));
    if (!otc)
        throw new Error('Code de retour OAuth manquant.');

    const tokens = await apiRequest<TokenPair>(apiUrl, '/auth/oauth/exchange', {
        method: 'POST',
        body: { otc, codeVerifier: pkce.verifier },
    });
    return { accessToken: tokens.accessToken, refreshToken: tokens.refreshToken };
}

// Lance la liaison d'un provider sur le compte déjà connecté (anti Link-CSRF via confirm-link)
export async function startOAuthLink(
    apiUrl: string,
    provider: OAuthProvider,
    tokens: TokenPair,
    onTokensRefreshed: (next: TokenPair) => Promise<void>,
): Promise<OAuthProvider | null>
{
    const pkce = await createPkcePair();
    let activeTokens = tokens;
    async function trackRefresh(next: TokenPair): Promise<void>
    {
        activeTokens = next;
        await onTokensRefreshed(next);
    }

    let client = 'mobile';
    if (Platform.OS === 'web')
        client = 'web';

    const { authorizationUrl } = await authRequest<{ authorizationUrl: string }>(
        apiUrl,
        `/auth/oauth/link/${provider}?client=${client}&code_challenge=${encodeURIComponent(pkce.challenge)}`,
        activeTokens,
        trackRefresh,
        { method: 'POST' },
    );

    const safeAuthUrl = assertTrustedOAuthUrl(authorizationUrl, provider);

    if (Platform.OS === 'web')
    {
        await savePkceVerifier(pkce.verifier);
        window.location.assign(safeAuthUrl);
        return null;
    }

    const result = await WebBrowser.openAuthSessionAsync(safeAuthUrl, MOBILE_REDIRECT_URL);
    if (result.type !== 'success')
        return null;

    const { otc, error } = parseCallbackParams(result.url);
    if (error)
        throw new Error(formatOAuthError(error));
    if (!otc)
        throw new Error('Code de liaison OAuth manquant.');

    const confirmed = await authRequest<{ linked: OAuthProvider }>(
        apiUrl,
        '/auth/oauth/confirm-link',
        activeTokens,
        trackRefresh,
        { method: 'POST', body: { otc, codeVerifier: pkce.verifier } },
    );
    return confirmed.linked;
}

export async function getLinkedProviders(
    apiUrl: string,
    tokens: TokenPair,
    onTokensRefreshed: (next: TokenPair) => Promise<void>,
): Promise<OAuthProvider[]>
{
    const res = await authRequest<{ providers: OAuthProvider[] }>(
        apiUrl,
        '/auth/oauth/accounts',
        tokens,
        onTokensRefreshed,
    );
    return res.providers;
}

export async function unlinkOAuthProvider(
    apiUrl: string,
    provider: OAuthProvider,
    tokens: TokenPair,
    onTokensRefreshed: (next: TokenPair) => Promise<void>,
): Promise<void>
{
    await authRequest(apiUrl, `/auth/oauth/unlink/${provider}`, tokens, onTokensRefreshed, {
        method: 'DELETE',
    });
}

export interface WebCallbackOutcome
{
    tokens?: TokenPair;
    linkedProvider?: OAuthProvider;
    error?: string;
}

// Au retour sur /auth/callback?mode=...&otc=... dans le navigateur Web
export async function handleWebOAuthCallback(
    apiUrl: string,
    existingTokens: TokenPair | null,
    onTokensRefreshed: (next: TokenPair) => Promise<void>,
): Promise<WebCallbackOutcome | null>
{
    if (Platform.OS !== 'web')
        return null;

    const pathname = window.location.pathname.replace(/\/+$/, '');
    if (pathname !== '/auth/callback')
        return null;

    const params = new URLSearchParams(window.location.search);
    const mode = params.get('mode');
    const otc = params.get('otc');
    const error = params.get('error');
    if (!mode && !otc && !error)
        return null;

    // Nettoie tout de suite ?otc=... de la barre d'adresse
    window.history.replaceState({}, '', '/');

    const verifier = await consumePkceVerifier();
    if (error)
        return { error: formatOAuthError(error) };
    if (!otc || !verifier)
        return { error: 'Session OAuth expirée ou invalide. Réessaie.' };

    if (mode === 'link')
    {
        if (!existingTokens)
            return { error: 'Connecte-toi d abord pour confirmer la liaison.' };
        const res = await authRequest<{ linked: OAuthProvider }>(
            apiUrl,
            '/auth/oauth/confirm-link',
            existingTokens,
            onTokensRefreshed,
            { method: 'POST', body: { otc, codeVerifier: verifier } },
        );
        return { linkedProvider: res.linked };
    }

    const res = await apiRequest<TokenPair>(apiUrl, '/auth/oauth/exchange', {
        method: 'POST',
        body: { otc, codeVerifier: verifier },
    });
    return { tokens: { accessToken: res.accessToken, refreshToken: res.refreshToken } };
}

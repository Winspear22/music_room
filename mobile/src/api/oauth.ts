/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   oauth.ts                                           :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: adnen <adnen@student.42.fr>                +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/08 03:45:00 by adnen             #+#    #+#             */
/*   Updated: 2026/12/08 07:00:00 by adnen            ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import * as Crypto from 'expo-crypto';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { Platform } from 'react-native';
import { ApiError, apiRequest, authRequest, isValidTokenPair, normalizeBaseUrl, type TokenPair } from './client';
import {
    consumePendingLinkProvider,
    consumePkceVerifier,
    savePendingLinkProvider,
    savePkceVerifier,
} from './storage';

WebBrowser.maybeCompleteAuthSession();

export type OAuthProvider = 'google' | 'facebook' | '42';

export type LinkIssueReason =
    | 'already_linked_other'
    | 'already_linked_self'
    | 'wrong_account'
    | 'access_denied'
    | 'expired'
    | 'unauthorized'
    | 'unavailable'
    | 'generic';

export interface OAuthLinkIssue
{
    provider: OAuthProvider | null;
    reason: LinkIssueReason;
    title: string;
    message: string;
}

const MOBILE_REDIRECT_URL = 'musicroom://auth/callback';

// En build natif -> musicroom://auth/callback ; sous Expo Go -> exp(s)://<host>/--/auth/callback
function normalizeExpoBaseToCallback(rawUrl: string): string | null
{
    const trimmed = rawUrl.trim();
    if (!trimmed.startsWith('exp://') && !trimmed.startsWith('exps://'))
        return null;
    const withoutQuery = trimmed.split(/[?#]/)[0];
    const beforeExpoPath = withoutQuery.split('/--')[0].replace(/\/+$/, '');
    if (!beforeExpoPath)
        return null;
    return `${beforeExpoPath}/--/auth/callback`;
}

async function resolveMobileRedirectUrl(): Promise<string>
{
    try
    {
        const created = Linking.createURL('auth/callback');
        if (created && (created.startsWith('exp://') || created.startsWith('exps://')))
            return created;
        // Sous Expo Go, si createURL renvoie le scheme natif (musicroom://), on récupère l'URL Expo Go réelle
        const initialUrl = await Linking.getInitialURL();
        const fromInitial = initialUrl ? normalizeExpoBaseToCallback(initialUrl) : null;
        if (fromInitial)
            return fromInitial;
        if (created)
            return created;
    }
    catch
    {
        try
        {
            const initialUrl = await Linking.getInitialURL();
            const fromInitial = initialUrl ? normalizeExpoBaseToCallback(initialUrl) : null;
            if (fromInitial)
                return fromInitial;
        }
        catch
        {
            // Fallback sur le scheme natif déclaré dans app.json
        }
    }
    return MOBILE_REDIRECT_URL;
}

// Liste blanche stricte des hôtes OAuth autorisés (bloque open redirect / javascript: via serveur tiers)
const TRUSTED_OAUTH_HOSTS: Record<OAuthProvider, string> = {
    google: 'accounts.google.com',
    facebook: 'www.facebook.com',
    42: 'api.intra.42.fr',
};

const PROVIDER_LABELS: Record<OAuthProvider, string> = {
    google: 'Google',
    facebook: 'Facebook',
    42: 'Intra 42',
};

export function formatProviderLabel(provider: OAuthProvider): string
{
    return PROVIDER_LABELS[provider];
}

function assertTrustedOAuthUrl(rawUrl: string, provider: OAuthProvider): string
{
    let parsed: URL;
    try
    {
        parsed = new URL(rawUrl);
    }
    catch
    {
        throw new Error('URL d\'autorisation OAuth invalide.');
    }
    if (parsed.protocol !== 'https:' || parsed.hostname !== TRUSTED_OAUTH_HOSTS[provider])
        throw new Error(`Redirection OAuth non fiable refusée pour ${provider}.`);
    return parsed.toString();
}

const ERROR_LABELS: Record<string, string> = {
    access_denied: 'Connexion annulée.',
    conflict: 'Un compte existe déjà avec cet email. Connecte-toi puis lie ce compte depuis ton profil.',
    unauthorized: 'Authentification OAuth refusée ou email non vérifié.',
    unavailable: 'Ce service de connexion n\'est pas activé sur ce serveur.',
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
    return ERROR_LABELS[code] ?? 'Erreur lors de l\'authentification OAuth.';
}

export function formatUnlinkError(raw: string, label: string): string
{
    const lower = raw.toLowerCase();
    if (lower.includes('only login method'))
        return `Impossible de délier ${label} : c'est ton seul moyen de connexion. Lie d'abord un autre compte (Google, Facebook ou Intra 42) ou définis un mot de passe.`;
    if (lower.includes('account linked'))
        return `Aucun compte ${label} n'est actuellement lié à ton profil.`;
    return raw;
}

function providerTag(provider: OAuthProvider | null): string
{
    if (!provider)
        return 'externe';
    return formatProviderLabel(provider);
}

// Distingue un OTC expiré (401 de consumePending) d'une vraie session JWT expirée
export function isOAuthCodeExpiredError(err: unknown): boolean
{
    if (!(err instanceof ApiError) || err.status !== 401)
        return false;
    const lower = err.message.toLowerCase();
    return lower.includes('exchange code') || lower.includes('code_verifier');
}

export function isSessionExpiredError(err: unknown): boolean
{
    if (!(err instanceof ApiError) || err.status !== 401)
        return false;
    return !isOAuthCodeExpiredError(err);
}

export function buildLinkIssueFromCode(code: string, provider: OAuthProvider | null): OAuthLinkIssue
{
    const label = providerTag(provider);
    if (code === 'access_denied')
    {
        return {
            provider,
            reason: 'access_denied',
            title: `Liaison ${label} annulée`,
            message: `Tu as annulé l'autorisation sur ${label}. Aucun changement n'a été fait sur ton compte.`,
        };
    }
    if (code === 'expired')
    {
        return {
            provider,
            reason: 'expired',
            title: 'Demande de liaison expirée',
            message: 'Le code de confirmation a expiré (60 s max) ou a déjà été utilisé. Choisis simplement un compte ci-dessous pour réessayer.',
        };
    }
    if (code === 'conflict')
    {
        return {
            provider,
            reason: 'already_linked_other',
            title: `Ce compte ${label} est déjà utilisé`,
            message: `Ce compte ${label} est déjà associé à un autre compte Music Room. Par sécurité, deux comptes distincts ne peuvent pas être fusionnés automatiquement.`,
        };
    }
    if (code === 'unauthorized')
    {
        return {
            provider,
            reason: 'unauthorized',
            title: `Autorisation ${label} refusée`,
            message: `${label} a refusé l'authentification ou l'adresse email de ce compte n'est pas vérifiée.`,
        };
    }
    if (code === 'unavailable')
    {
        return {
            provider,
            reason: 'unavailable',
            title: `${label} indisponible`,
            message: `La connexion ${label} n'est pas encore activée sur ce serveur.`,
        };
    }
    return {
        provider,
        reason: 'generic',
        title: `Impossible de lier ${label}`,
        message: 'La demande de liaison n\'a pas pu aboutir. Réessaie avec le compte souhaité.',
    };
}

export function buildLinkIssueFromError(err: unknown, provider: OAuthProvider | null): OAuthLinkIssue
{
    const label = providerTag(provider);
    if (isOAuthCodeExpiredError(err))
        return buildLinkIssueFromCode('expired', provider);

    if (err instanceof ApiError)
    {
        const lower = err.message.toLowerCase();
        if (err.status === 409 && lower.includes('already linked to another user'))
        {
            return {
                provider,
                reason: 'already_linked_other',
                title: `Ce compte ${label} est déjà utilisé`,
                message: `Ce compte ${label} est déjà associé à un autre compte Music Room. Par sécurité, deux comptes distincts ne peuvent pas être fusionnés automatiquement.`,
            };
        }
        if (err.status === 409 && lower.includes('already have a'))
        {
            return {
                provider,
                reason: 'already_linked_self',
                title: `Un compte ${label} est déjà lié`,
                message: `Ton profil possède déjà un compte ${label} lié. Délie-le d'abord si tu veux le remplacer par un autre.`,
            };
        }
        if (err.status === 403)
        {
            return {
                provider,
                reason: 'wrong_account',
                title: 'Demande de liaison refusée',
                message: 'Cette demande de liaison appartient à une autre session. Relance-la depuis ton compte actuel.',
            };
        }
        if (err.status === 503)
            return buildLinkIssueFromCode('unavailable', provider);
    }

    let message = `Impossible de lier ton compte ${label}. Réessaie avec le compte souhaité.`;
    if (err instanceof Error && err.message.trim())
        message = err.message;
    return {
        provider,
        reason: 'generic',
        title: `Impossible de lier ${label}`,
        message,
    };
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
    // Coupe avant # (Facebook ajoute #_=_ à la fin des URLs de retour OAuth)
    const hashIndex = url.indexOf('#', queryIndex);
    let queryString = url.slice(queryIndex + 1);
    if (hashIndex !== -1)
        queryString = url.slice(queryIndex + 1, hashIndex);
    const params = new URLSearchParams(queryString);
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

    const mobileRedirectUrl = await resolveMobileRedirectUrl();
    const authUrl = `${cleanBase}/auth/oauth/${provider}?client=mobile&code_challenge=${encodeURIComponent(pkce.challenge)}&redirect_uri=${encodeURIComponent(mobileRedirectUrl)}`;
    const result = await WebBrowser.openAuthSessionAsync(authUrl, mobileRedirectUrl);
    if (result.type !== 'success')
        return null;

    const { otc, error } = parseCallbackParams(result.url);
    if (error)
        throw new Error(formatOAuthError(error));
    if (!otc)
        throw new Error('Code de retour OAuth manquant.');

    const tokens = await apiRequest<unknown>(apiUrl, '/auth/oauth/exchange', {
        method: 'POST',
        body: { otc, codeVerifier: pkce.verifier },
    });
    if (!isValidTokenPair(tokens))
        throw new Error('Réponse de connexion OAuth invalide.');
    return { accessToken: tokens.accessToken, refreshToken: tokens.refreshToken };
}

export interface MobileLinkResult
{
    linked?: OAuthProvider;
    issue?: OAuthLinkIssue;
    cancelled?: boolean;
}

// Lance la liaison d'un provider sur le compte déjà connecté (anti Link-CSRF via confirm-link)
export async function startOAuthLink(
    apiUrl: string,
    provider: OAuthProvider,
    tokens: TokenPair,
    onTokensRefreshed: (next: TokenPair) => Promise<void>,
): Promise<MobileLinkResult | null>
{
    const pkce = await createPkcePair();
    let activeTokens = tokens;
    async function trackRefresh(next: TokenPair): Promise<void>
    {
        activeTokens = next;
        await onTokensRefreshed(next);
    }

    let client = 'mobile';
    let mobileRedirectUrl = MOBILE_REDIRECT_URL;
    let redirectQuery = '';
    if (Platform.OS === 'web')
    {
        client = 'web';
    }
    else
    {
        mobileRedirectUrl = await resolveMobileRedirectUrl();
        redirectQuery = `&redirect_uri=${encodeURIComponent(mobileRedirectUrl)}`;
    }

    const { authorizationUrl } = await authRequest<{ authorizationUrl: string }>(
        apiUrl,
        `/auth/oauth/link/${provider}?client=${client}&code_challenge=${encodeURIComponent(pkce.challenge)}${redirectQuery}`,
        activeTokens,
        trackRefresh,
        { method: 'POST' },
    );

    const safeAuthUrl = assertTrustedOAuthUrl(authorizationUrl, provider);

    if (Platform.OS === 'web')
    {
        await savePkceVerifier(pkce.verifier);
        await savePendingLinkProvider(provider);
        window.location.assign(safeAuthUrl);
        return null;
    }

    const result = await WebBrowser.openAuthSessionAsync(safeAuthUrl, mobileRedirectUrl);
    if (result.type !== 'success')
        return { cancelled: true };

    const { otc, error } = parseCallbackParams(result.url);
    if (error)
        return { issue: buildLinkIssueFromCode(error, provider) };
    if (!otc)
        return { issue: buildLinkIssueFromCode('expired', provider) };

    try
    {
        const confirmed = await authRequest<{ linked: OAuthProvider }>(
            apiUrl,
            '/auth/oauth/confirm-link',
            activeTokens,
            trackRefresh,
            {
                method: 'POST',
                body: { otc, codeVerifier: pkce.verifier },
                skipRefreshOn401: isOAuthCodeExpiredError,
            },
        );
        return { linked: confirmed.linked };
    }
    catch (err)
    {
        if (isSessionExpiredError(err))
            throw err;
        return { issue: buildLinkIssueFromError(err, provider) };
    }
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
    linkIssue?: OAuthLinkIssue;
    sessionExpired?: boolean;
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
    const pendingProvider = await consumePendingLinkProvider();

    if (mode === 'link')
    {
        if (!existingTokens)
            return { error: 'Connecte-toi d\'abord pour confirmer la liaison.' };
        if (error)
            return { linkIssue: buildLinkIssueFromCode(error, pendingProvider) };
        if (!otc || !verifier)
            return { linkIssue: buildLinkIssueFromCode('expired', pendingProvider) };
        try
        {
            const res = await authRequest<{ linked: OAuthProvider }>(
                apiUrl,
                '/auth/oauth/confirm-link',
                existingTokens,
                onTokensRefreshed,
                {
                    method: 'POST',
                    body: { otc, codeVerifier: verifier },
                    skipRefreshOn401: isOAuthCodeExpiredError,
                },
            );
            return { linkedProvider: res.linked };
        }
        catch (err)
        {
            if (isSessionExpiredError(err))
            {
                return {
                    sessionExpired: true,
                    error: 'Ta session a expiré. Reconnecte-toi pour lier ce compte.',
                };
            }
            return { linkIssue: buildLinkIssueFromError(err, pendingProvider) };
        }
    }

    if (error)
        return { error: formatOAuthError(error) };
    if (!otc || !verifier)
        return { error: 'Session OAuth expirée ou invalide. Réessaie.' };

    try
    {
        const res = await apiRequest<unknown>(apiUrl, '/auth/oauth/exchange', {
            method: 'POST',
            body: { otc, codeVerifier: verifier },
        });
        if (!isValidTokenPair(res))
            return { error: 'Réponse de connexion OAuth invalide. Réessaie.' };
        return { tokens: { accessToken: res.accessToken, refreshToken: res.refreshToken } };
    }
    catch (err)
    {
        if (err instanceof Error && err.message.trim())
            return { error: err.message };
        return { error: 'Erreur lors de la connexion OAuth. Réessaie.' };
    }
}

import * as Crypto from 'expo-crypto';
import * as WebBrowser from 'expo-web-browser';
import { Platform } from 'react-native';
import { createPkcePair } from '../api/oauth';

// Client ID is public. Spotify's client secret must never be embedded in the app.
const CLIENT_ID = 'c1671a41607f406ca7cb1544f61c2022';
const NATIVE_REDIRECT = 'musicroom-spotify://callback';
const PENDING_KEY = 'musicroom_spotify_pkce';
const SCOPES = 'playlist-read-private playlist-read-collaborative playlist-modify-private playlist-modify-public streaming user-read-playback-state user-modify-playback-state';

interface PendingAuthorization { state: string; verifier: string; redirectUri: string }
export interface SpotifyPlaylist { id: string; name: string; collaborative: boolean; owner: { display_name: string | null } }
export interface SpotifyTrack { id: string; name: string; artist: string }
let activeToken: string | null = null;
const tokenSubscribers = new Set<() => void>();

export function getActiveSpotifyToken(): string | null { return activeToken; }
export function setActiveSpotifyToken(token: string | null): void {
    if (activeToken === token) return;
    activeToken = token;
    tokenSubscribers.forEach(notify => notify());
}
export function subscribeSpotifyToken(notify: () => void): () => void {
    tokenSubscribers.add(notify);
    return () => { tokenSubscribers.delete(notify); };
}

export async function controlSpotifyPlayback(token: string, action: string, method: 'PUT' | 'POST', body?: object): Promise<void>
{
    if (!/^(play(?:\?device_id=[A-Za-z0-9%_-]+)?|pause|previous|next)$/.test(action))
        throw new Error('Commande Spotify invalide.');
    const response = await fetch(`https://api.spotify.com/v1/me/player/${action}`, {
        method,
        headers: { Authorization: `Bearer ${token}`, ...(body ? { 'Content-Type': 'application/json' } : {}) },
        ...(body ? { body: JSON.stringify(body) } : {}),
    });
    if (response.status === 401) throw new Error('Session Spotify expirée. Reconnecte ton compte.');
    if (response.status === 403) throw new Error('La lecture nécessite Spotify Premium et les autorisations de lecture. Reconnecte ton compte.');
    if (response.status === 404) throw new Error('Aucun lecteur Spotify actif. Ouvre Spotify sur ton appareil et réessaie.');
    if (!response.ok) throw new Error(`Impossible de contrôler Spotify (${response.status}).`);
}

export function isSpotifyWebCallback(): boolean
{
    if (Platform.OS !== 'web' || window.location.pathname !== '/playlists') return false;
    const params = new URLSearchParams(window.location.search);
    return !!window.sessionStorage.getItem(PENDING_KEY) && (params.has('code') || params.has('error'));
}

async function exchange(callback: string, pending: PendingAuthorization): Promise<string>
{
    const url = new URL(callback);
    if (url.searchParams.get('state') !== pending.state)
        throw new Error('La connexion Spotify a expiré ou son état est invalide.');
    if (url.searchParams.has('error'))
        throw new Error('Connexion Spotify annulée ou refusée.');
    const code = url.searchParams.get('code');
    if (!code)
        throw new Error('Code de connexion Spotify manquant.');
    const response = await fetch('https://accounts.spotify.com/api/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ client_id: CLIENT_ID, grant_type: 'authorization_code', code, redirect_uri: pending.redirectUri, code_verifier: pending.verifier }).toString(),
    });
    if (!response.ok)
        throw new Error('Impossible de finaliser la connexion Spotify. Vérifie les URI de redirection.');
    const body: unknown = await response.json();
    if (!body || typeof body !== 'object' || !('access_token' in body) || typeof body.access_token !== 'string')
        throw new Error('Réponse Spotify invalide.');
    return body.access_token;
}

export async function connectSpotify(): Promise<string | null>
{
    if (Platform.OS === 'web' && window.location.hostname === 'localhost')
        throw new Error('Ouvre Music Room avec 127.0.0.1 au lieu de localhost avant de connecter Spotify.');
    const { verifier, challenge } = await createPkcePair();
    const random = await Crypto.getRandomBytesAsync(32);
    const state = Array.from(random, b => b.toString(16).padStart(2, '0')).join('');
    const redirectUri = Platform.OS === 'web' ? `${window.location.origin}/playlists` : NATIVE_REDIRECT;
    const pending = { state, verifier, redirectUri };
    const url = `https://accounts.spotify.com/authorize?${new URLSearchParams({ client_id: CLIENT_ID, response_type: 'code', redirect_uri: redirectUri, code_challenge_method: 'S256', code_challenge: challenge, scope: SCOPES, state }).toString()}`;
    if (Platform.OS === 'web')
    {
        window.sessionStorage.setItem(PENDING_KEY, JSON.stringify(pending));
        window.location.assign(url);
        return null;
    }
    const result = await WebBrowser.openAuthSessionAsync(url, redirectUri);
    if (result.type !== 'success')
        return null;
    return exchange(result.url, pending);
}

export async function completeSpotifyWebCallback(): Promise<string | null>
{
    if (Platform.OS !== 'web') return null;
    const url = new URL(window.location.href);
    if (!url.searchParams.has('code') && !url.searchParams.has('error')) return null;
    const saved = window.sessionStorage.getItem(PENDING_KEY);
    if (!saved) return null;
    window.sessionStorage.removeItem(PENDING_KEY);
    window.history.replaceState({}, '', url.pathname);
    let pending: PendingAuthorization;
    try { pending = JSON.parse(saved) as PendingAuthorization; }
    catch { throw new Error('Session Spotify expirée.'); }
    if (!pending.state || !pending.verifier || pending.redirectUri !== `${window.location.origin}/playlists`)
        throw new Error('Session Spotify invalide.');
    return exchange(url.toString(), pending);
}

export async function getSpotifyPlaylists(accessToken: string): Promise<SpotifyPlaylist[]>
{
    const response = await fetch('https://api.spotify.com/v1/me/playlists?limit=50', {
        headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (!response.ok) throw new Error('Impossible de charger les playlists Spotify. Reconnecte ton compte.');
    const data: unknown = await response.json();
    if (!data || typeof data !== 'object' || !('items' in data) || !Array.isArray(data.items))
        throw new Error('Réponse Spotify invalide.');
    return data.items.filter((item: unknown): item is SpotifyPlaylist => {
        if (!item || typeof item !== 'object') return false;
        const p = item as SpotifyPlaylist;
        return typeof p.id === 'string' && /^[a-zA-Z0-9]+$/.test(p.id)
            && typeof p.name === 'string' && typeof p.collaborative === 'boolean'
            && !!p.owner && typeof p.owner === 'object';
    });
}

export async function createCollaborativePlaylist(accessToken: string, name: string): Promise<void>
{
    const trimmed = name.trim();
    if (!trimmed || trimmed.length > 100) throw new Error('Choisis un nom de 1 à 100 caractères.');
    const response = await fetch('https://api.spotify.com/v1/me/playlists', {
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: trimmed, public: false, collaborative: true }),
    });
    if (!response.ok) throw new Error('Création refusée par Spotify. Vérifie les accès de ton application et réessaie.');
}

function parseTrack(value: unknown): SpotifyTrack | null
{
    if (!value || typeof value !== 'object') return null;
    const item = value as { id?: unknown; name?: unknown; artists?: unknown };
    if (typeof item.id !== 'string' || !/^[a-zA-Z0-9]+$/.test(item.id) || typeof item.name !== 'string') return null;
    const artists = Array.isArray(item.artists)
        ? item.artists.flatMap((artist: unknown) => artist && typeof artist === 'object' && 'name' in artist && typeof artist.name === 'string' ? [artist.name] : [])
        : [];
    return { id: item.id, name: item.name, artist: artists.join(', ') || 'Artiste inconnu' };
}

async function spotifyJson(accessToken: string, path: string, init?: RequestInit): Promise<unknown>
{
    const response = await fetch(`https://api.spotify.com/v1${path}`, {
        ...init,
        headers: { Authorization: `Bearer ${accessToken}`, ...(init?.body ? { 'Content-Type': 'application/json' } : {}) },
    });
    if (response.status === 401) throw new Error('Ta session Spotify a expiré. Déconnecte-toi puis reconnecte-toi.');
    if (response.status === 403) throw new Error('Spotify refuse cette action. Vérifie que tu es invité à modifier cette playlist et que ton compte est autorisé dans le tableau de bord Spotify.');
    if (response.status === 429) throw new Error('Spotify reçoit trop de demandes. Réessaie dans quelques instants.');
    if (!response.ok) throw new Error(`Spotify ne peut pas effectuer cette action (${response.status}).`);
    return response.json();
}

export async function searchSpotifyTracks(accessToken: string, query: string): Promise<SpotifyTrack[]>
{
    const q = query.trim();
    if (!q || q.length > 100) throw new Error('Saisis une recherche de 1 à 100 caractères.');
    const params = new URLSearchParams({ q, type: 'track', limit: '10' });
    const body = await spotifyJson(accessToken, `/search?${params}`) as { tracks?: { items?: unknown[] } };
    if (!Array.isArray(body?.tracks?.items)) throw new Error('Réponse de recherche Spotify invalide.');
    return body.tracks.items.map(parseTrack).filter((track): track is SpotifyTrack => track !== null);
}

export async function getSpotifyPlaylistTracks(accessToken: string, playlistId: string): Promise<SpotifyTrack[]>
{
    if (!/^[a-zA-Z0-9]+$/.test(playlistId)) throw new Error('Playlist Spotify invalide.');
    const body = await spotifyJson(accessToken, `/playlists/${playlistId}/items?limit=100`) as { items?: { item?: unknown; track?: unknown }[] };
    if (!Array.isArray(body?.items)) throw new Error('Réponse de playlist Spotify invalide.');
    return body.items.map(entry => parseTrack(entry?.item ?? entry?.track)).filter((track): track is SpotifyTrack => track !== null);
}

export async function addSpotifyTrack(accessToken: string, playlistId: string, trackId: string): Promise<void>
{
    if (!/^[a-zA-Z0-9]+$/.test(playlistId) || !/^[a-zA-Z0-9]+$/.test(trackId))
        throw new Error('Identifiant Spotify invalide.');
    await spotifyJson(accessToken, `/playlists/${playlistId}/items`, {
        method: 'POST', body: JSON.stringify({ uris: [`spotify:track:${trackId}`] }),
    });
}

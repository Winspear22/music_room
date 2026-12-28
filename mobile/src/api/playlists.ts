import { authRequest, type TokenPair } from './client';

export type Visibility = 'PUBLIC' | 'PRIVATE';
export type Role = 'OWNER' | 'EDITOR' | 'VIEWER' | null;

export interface PlaylistSummary
{
    id: string;
    ownerId: string;
    name: string;
    description: string | null;
    visibility: Visibility;
    version: number;
    updatedAt: string;
}

export interface PlaylistTrack
{
    id: string;
    position: number;
    provider: string;
    externalId: string;
    title: string;
    artist: string | null;
    durationSec: number | null;
}

export interface Collaborator
{
    userId: string;
    role: 'EDITOR' | 'VIEWER';
}

export interface PlaylistDetail extends PlaylistSummary
{
    role: Role;
    tracks: PlaylistTrack[];
    collaborators: Collaborator[];
}

export interface MusicTrack
{
    provider: 'deezer';
    externalId: string;
    title: string;
    artist: string | null;
    durationSec: number | null;
    cover: string | null;
    previewUrl: string | null;
}

export interface Api
{
    apiUrl: string;
    tokens: TokenPair;
    onTokensRefreshed: (next: TokenPair) => Promise<void>;
}

const call = <T>(a: Api, path: string, method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE' = 'GET', body?: unknown) =>
    authRequest<T>(a.apiUrl, path, a.tokens, a.onTokensRefreshed, { method, ...(body === undefined ? {} : { body }) });

export const listPlaylists = (a: Api) => call<PlaylistSummary[]>(a, '/playlists');
export const getPlaylist = (a: Api, id: string) => call<PlaylistDetail>(a, `/playlists/${id}`);
export const createPlaylist = (a: Api, name: string, visibility: Visibility) =>
    call<PlaylistSummary>(a, '/playlists', 'POST', { name, visibility });
export const updatePlaylist = (a: Api, id: string, patch: { name?: string; visibility?: Visibility }) =>
    call<PlaylistSummary>(a, `/playlists/${id}`, 'PATCH', patch);
export const deletePlaylist = (a: Api, id: string) => call<void>(a, `/playlists/${id}`, 'DELETE');
export const addTrack = (a: Api, id: string, t: MusicTrack) =>
    call<PlaylistTrack>(a, `/playlists/${id}/tracks`, 'POST', {
        provider: t.provider,
        externalId: t.externalId,
        title: t.title,
        ...(t.artist ? { artist: t.artist } : {}),
        ...(t.durationSec !== null ? { durationSec: t.durationSec } : {}),
    });
export const moveTrack = (a: Api, id: string, trackId: string, position: number) =>
    call<PlaylistTrack>(a, `/playlists/${id}/tracks/${trackId}`, 'PATCH', { position });
export const removeTrack = (a: Api, id: string, trackId: string) =>
    call<void>(a, `/playlists/${id}/tracks/${trackId}`, 'DELETE');
export const setCollaborator = (a: Api, id: string, userId: string, role: 'EDITOR' | 'VIEWER') =>
    call<Collaborator>(a, `/playlists/${id}/collaborators`, 'PUT', { userId, role });
export const removeCollaborator = (a: Api, id: string, userId: string) =>
    call<void>(a, `/playlists/${id}/collaborators/${userId}`, 'DELETE');
export const searchMusic = (a: Api, q: string) =>
    call<MusicTrack[]>(a, `/music/search?q=${encodeURIComponent(q.trim())}`);
export const getMusicTrack = (a: Api, externalId: string) =>
    call<MusicTrack>(a, `/music/deezer/${encodeURIComponent(externalId)}`);

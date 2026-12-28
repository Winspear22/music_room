import { authRequest } from './client';
import type { Api, PlaylistTrack } from './playlists';

export interface DeviceInfo { id: string; ownerId: string; name: string; platform: string }
export interface Delegations { granted: Array<{ userId: string }>; received: Array<{ userId: string }> }

export interface PlayerView
{
    ownerId: string;
    playlistId: string | null;
    trackIndex: number;
    status: 'PLAYING' | 'PAUSED';
    positionMs: number;
    activeDeviceId: string | null;
    revision: number;
    updatedAt: string;
    trackCount: number;
    currentTrack: PlaylistTrack | null;
    devices: DeviceInfo[];
}

export type PlayerCommand =
    | { action: 'PLAY' | 'PAUSE' | 'NEXT' | 'PREVIOUS' }
    | { action: 'SEEK'; positionMs: number }
    | { action: 'LOAD'; playlistId: string }
    | { action: 'SET_DEVICE'; deviceId: string };

const call = <T>(a: Api, path: string, method: 'GET' | 'POST' | 'PUT' | 'DELETE' = 'GET', body?: unknown) =>
    authRequest<T>(a.apiUrl, path, a.tokens, a.onTokensRefreshed, { method, ...(body === undefined ? {} : { body }) });

export const registerDevice = (a: Api, name: string, platform: string) =>
    call<DeviceInfo>(a, '/devices', 'POST', { name, platform });
export const listDevices = (a: Api) => call<DeviceInfo[]>(a, '/devices');
export const removeDevice = (a: Api, id: string) => call<void>(a, `/devices/${id}`, 'DELETE');
export const listDelegations = (a: Api) => call<Delegations>(a, '/delegations');
export const grantDelegation = (a: Api, friendId: string) => call<unknown>(a, `/delegations/${friendId}`, 'PUT');
export const revokeDelegation = (a: Api, ownerId: string, delegateId: string) =>
    call<void>(a, `/delegations/${ownerId}/${delegateId}`, 'DELETE');
export const getPlayer = (a: Api, ownerId: string) => call<PlayerView>(a, `/players/${ownerId}`);
export const sendCommand = (a: Api, ownerId: string, cmd: PlayerCommand) =>
    call<PlayerView>(a, `/players/${ownerId}/commands`, 'POST', cmd);

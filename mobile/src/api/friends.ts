/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   friends.ts                                         :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: adnen <adnen@student.42.fr>                +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/08 05:24:00 by adnen             #+#    #+#             */
/*   Updated: 2026/12/08 05:24:00 by adnen            ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import { authRequest, type TokenPair } from './client';

export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface PublicProfile
{
    id: string;
    username: string;
    displayName: string | null;
    avatarUrl: string | null;
    bio: string | null;
    musicPreferences?: {
        genres?: string[];
        artists?: string[];
        moods?: string[];
    };
    friendsInfo?: {
        city?: string;
        birthDate?: string;
        instagramHandle?: string;
        favoriteVenue?: string;
    };
    createdAt: string;
}

export interface FriendshipSummary
{
    id: string;
    requesterId: string;
    addresseeId: string;
    status: 'PENDING' | 'ACCEPTED' | 'REJECTED' | 'BLOCKED';
    createdAt: string;
    updatedAt: string;
}

export interface FriendRequestItem
{
    id: string;
    createdAt: string;
    user: PublicProfile;
}

export interface BlockedUserItem
{
    id: string;
    username: string;
    displayName: string | null;
    avatarUrl: string | null;
    blockedAt: string;
}

export interface FriendsOverview
{
    friends: PublicProfile[];
    incoming: FriendRequestItem[];
    outgoing: FriendRequestItem[];
    blocked: BlockedUserItem[];
}

function assertUuid(id: string): string
{
    if (!UUID_RE.test(id))
        throw new Error('Identifiant utilisateur invalide.');
    return encodeURIComponent(id);
}

// Charge les 4 listes séquentiellement avec suivi de token (évite tout snapshot JWT périmé)
export async function loadFriendsOverview(
    apiUrl: string,
    tokens: TokenPair,
    onTokensRefreshed: (next: TokenPair) => Promise<void>,
): Promise<FriendsOverview>
{
    let active = tokens;
    async function track(next: TokenPair): Promise<void>
    {
        active = next;
        await onTokensRefreshed(next);
    }

    const friends = await authRequest<PublicProfile[]>(apiUrl, '/friends', active, track);
    const incoming = await authRequest<FriendRequestItem[]>(apiUrl, '/friends/requests/incoming', active, track);
    const outgoing = await authRequest<FriendRequestItem[]>(apiUrl, '/friends/requests/outgoing', active, track);
    const blocked = await authRequest<BlockedUserItem[]>(apiUrl, '/friends/blocked', active, track);
    return { friends, incoming, outgoing, blocked };
}

export function searchUsers(
    apiUrl: string,
    query: string,
    tokens: TokenPair,
    onTokensRefreshed: (next: TokenPair) => Promise<void>,
): Promise<PublicProfile[]>
{
    const encoded = encodeURIComponent(query.trim());
    return authRequest<PublicProfile[]>(apiUrl, `/users/search?q=${encoded}`, tokens, onTokensRefreshed);
}

export function getUserProfile(
    apiUrl: string,
    userId: string,
    tokens: TokenPair,
    onTokensRefreshed: (next: TokenPair) => Promise<void>,
): Promise<PublicProfile>
{
    return authRequest<PublicProfile>(apiUrl, `/users/${assertUuid(userId)}`, tokens, onTokensRefreshed);
}

export function sendFriendRequest(
    apiUrl: string,
    userId: string,
    tokens: TokenPair,
    onTokensRefreshed: (next: TokenPair) => Promise<void>,
): Promise<FriendshipSummary>
{
    return authRequest<FriendshipSummary>(
        apiUrl,
        `/friends/requests/${assertUuid(userId)}`,
        tokens,
        onTokensRefreshed,
        { method: 'POST' },
    );
}

export function acceptFriendRequest(
    apiUrl: string,
    requestId: string,
    tokens: TokenPair,
    onTokensRefreshed: (next: TokenPair) => Promise<void>,
): Promise<FriendshipSummary>
{
    return authRequest<FriendshipSummary>(
        apiUrl,
        `/friends/requests/${assertUuid(requestId)}/accept`,
        tokens,
        onTokensRefreshed,
        { method: 'PATCH' },
    );
}

export function rejectFriendRequest(
    apiUrl: string,
    requestId: string,
    tokens: TokenPair,
    onTokensRefreshed: (next: TokenPair) => Promise<void>,
): Promise<FriendshipSummary>
{
    return authRequest<FriendshipSummary>(
        apiUrl,
        `/friends/requests/${assertUuid(requestId)}/reject`,
        tokens,
        onTokensRefreshed,
        { method: 'PATCH' },
    );
}

export function removeFriend(
    apiUrl: string,
    userId: string,
    tokens: TokenPair,
    onTokensRefreshed: (next: TokenPair) => Promise<void>,
): Promise<void>
{
    return authRequest<void>(
        apiUrl,
        `/friends/${assertUuid(userId)}`,
        tokens,
        onTokensRefreshed,
        { method: 'DELETE' },
    );
}

export function blockUser(
    apiUrl: string,
    userId: string,
    tokens: TokenPair,
    onTokensRefreshed: (next: TokenPair) => Promise<void>,
): Promise<void>
{
    return authRequest<void>(
        apiUrl,
        `/friends/block/${assertUuid(userId)}`,
        tokens,
        onTokensRefreshed,
        { method: 'POST' },
    );
}

export function unblockUser(
    apiUrl: string,
    userId: string,
    tokens: TokenPair,
    onTokensRefreshed: (next: TokenPair) => Promise<void>,
): Promise<void>
{
    return authRequest<void>(
        apiUrl,
        `/friends/block/${assertUuid(userId)}`,
        tokens,
        onTokensRefreshed,
        { method: 'DELETE' },
    );
}

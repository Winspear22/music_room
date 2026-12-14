/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   FriendsScreen.tsx                                  :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: adnen <adnen@student.42.fr>                +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/08 05:24:00 by adnen             #+#    #+#             */
/*   Updated: 2026/12/08 05:24:00 by adnen            ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import { useEffect, useRef, useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { ApiError, type TokenPair } from '../api/client';
import { confirmAction } from '../api/confirm';
import {
    acceptFriendRequest,
    blockUser,
    type FriendsOverview,
    loadFriendsOverview,
    type PublicProfile,
    rejectFriendRequest,
    removeFriend,
    searchUsers,
    sendFriendRequest,
    unblockUser,
} from '../api/friends';
import { AlertBanner } from '../components/AlertBanner';
import { SimpleButton } from '../components/SimpleButton';
import { UserAvatar } from '../components/UserAvatar';
import { styles } from '../styles/styles';

type FriendsSubTab = 'friends' | 'requests' | 'search' | 'blocked';

interface FriendsScreenProps
{
    apiUrl: string;
    tokens: TokenPair;
    initialNotice: string;
    onTokensRefreshed: (next: TokenPair) => Promise<void>;
    onSessionExpired: () => Promise<void>;
    onViewUser: (userId: string) => void;
}

const EMPTY_OVERVIEW: FriendsOverview = {
    friends: [],
    incoming: [],
    outgoing: [],
    blocked: [],
};

export function FriendsScreen({
    apiUrl,
    tokens,
    initialNotice,
    onTokensRefreshed,
    onSessionExpired,
    onViewUser,
}: FriendsScreenProps)
{
    const tokensRef = useRef<TokenPair>(tokens);
    tokensRef.current = tokens;
    const searchSeqRef = useRef(0);
    const refreshSeqRef = useRef(0);
    const mountedRef = useRef(true);

    const [tab, setTab] = useState<FriendsSubTab>('friends');
    const [overview, setOverview] = useState<FriendsOverview>(EMPTY_OVERVIEW);
    const [query, setQuery] = useState('');
    const [results, setResults] = useState<PublicProfile[]>([]);
    const [hasSearched, setHasSearched] = useState(false);
    const [searching, setSearching] = useState(false);
    const [refreshing, setRefreshing] = useState(false);
    const [loading, setLoading] = useState(true);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const [success, setSuccess] = useState(initialNotice);

    useEffect(() =>
    {
        mountedRef.current = true;
        return () =>
        {
            mountedRef.current = false;
        };
    }, []);

    useEffect(() =>
    {
        if (initialNotice)
            setSuccess(initialNotice);
    }, [initialNotice]);

    async function syncTokens(next: TokenPair): Promise<void>
    {
        tokensRef.current = next;
        await onTokensRefreshed(next);
    }

    async function handleError(err: unknown, fallback: string): Promise<void>
    {
        if (!mountedRef.current)
            return;
        if (err instanceof ApiError && err.status === 401)
        {
            await onSessionExpired();
            return;
        }
        if (err instanceof Error)
            setError(err.message);
        else
            setError(fallback);
    }

    async function refreshAll(showLoader = false): Promise<boolean>
    {
        const seq = refreshSeqRef.current + 1;
        refreshSeqRef.current = seq;
        if (showLoader)
            setLoading(true);
        else
            setRefreshing(true);
        try
        {
            const data = await loadFriendsOverview(apiUrl, tokensRef.current, syncTokens);
            if (!mountedRef.current || seq !== refreshSeqRef.current)
                return false;
            setOverview(data);
            return true;
        }
        catch (err)
        {
            if (seq === refreshSeqRef.current)
                await handleError(err, 'Impossible de charger les amis.');
            return false;
        }
        finally
        {
            if (mountedRef.current && seq === refreshSeqRef.current)
            {
                if (showLoader)
                    setLoading(false);
                else
                    setRefreshing(false);
            }
        }
    }

    useEffect(() =>
    {
        void refreshAll(true);
    }, []);

    async function handleSearch(): Promise<void>
    {
        const trimmed = query.trim();
        setError('');
        if (trimmed.length < 2)
        {
            setError('Entre au moins 2 caractères pour rechercher un pseudo.');
            return;
        }
        if (trimmed.length > 50)
        {
            setError('La recherche ne peut pas dépasser 50 caractères.');
            return;
        }

        const seq = searchSeqRef.current + 1;
        searchSeqRef.current = seq;
        setSearching(true);
        try
        {
            const rows = await searchUsers(apiUrl, trimmed, tokensRef.current, syncTokens);
            if (!mountedRef.current || seq !== searchSeqRef.current)
                return;
            setResults(rows);
            setHasSearched(true);
        }
        catch (err)
        {
            if (seq === searchSeqRef.current)
                await handleError(err, 'Erreur pendant la recherche.');
        }
        finally
        {
            if (mountedRef.current && seq === searchSeqRef.current)
                setSearching(false);
        }
    }

    async function runAction(action: () => Promise<string>, fallbackError: string): Promise<void>
    {
        if (busy)
            return;
        setBusy(true);
        setError('');
        setSuccess('');
        try
        {
            const msg = await action();
            const refreshed = await refreshAll(false);
            if (refreshed && mountedRef.current)
                setSuccess(msg);
        }
        catch (err)
        {
            await handleError(err, fallbackError);
        }
        finally
        {
            if (mountedRef.current)
                setBusy(false);
        }
    }

    async function handleAdd(user: PublicProfile): Promise<void>
    {
        await runAction(async () =>
        {
            const res = await sendFriendRequest(apiUrl, user.id, tokensRef.current, syncTokens);
            if (res.status === 'ACCEPTED')
                return `Vous êtes maintenant amis avec @${user.username} !`;
            return `Demande envoyée à @${user.username}.`;
        }, 'Impossible d\'envoyer la demande.');
    }

    async function handleAccept(requestId: string, username: string): Promise<void>
    {
        await runAction(async () =>
        {
            await acceptFriendRequest(apiUrl, requestId, tokensRef.current, syncTokens);
            return `@${username} est maintenant dans tes amis !`;
        }, 'Impossible d\'accepter la demande.');
    }

    async function handleReject(requestId: string, username: string): Promise<void>
    {
        await runAction(async () =>
        {
            await rejectFriendRequest(apiUrl, requestId, tokensRef.current, syncTokens);
            return `Demande de @${username} refusée (cooldown 24 h activé).`;
        }, 'Impossible de refuser la demande.');
    }

    async function handleCancelOutgoing(userId: string, username: string): Promise<void>
    {
        await runAction(async () =>
        {
            await removeFriend(apiUrl, userId, tokensRef.current, syncTokens);
            return `Demande vers @${username} annulée.`;
        }, 'Impossible d\'annuler la demande.');
    }

    async function handleUnfriend(userId: string, username: string): Promise<void>
    {
        if (busy)
            return;
        const ok = await confirmAction(
            `Retirer @${username} ?`,
            'Cette personne n\'aura plus accès à tes informations réservées aux amis.',
        );
        if (!ok)
            return;
        await runAction(async () =>
        {
            await removeFriend(apiUrl, userId, tokensRef.current, syncTokens);
            return `@${username} retiré de tes amis.`;
        }, 'Impossible de retirer cet ami.');
    }

    async function handleBlock(userId: string, username: string): Promise<void>
    {
        if (busy)
            return;
        const ok = await confirmAction(
            `Bloquer @${username} ?`,
            'Votre amitié sera supprimée et vous ne pourrez plus voir vos profils ni vous envoyer de demandes.',
        );
        if (!ok)
            return;
        await runAction(async () =>
        {
            await blockUser(apiUrl, userId, tokensRef.current, syncTokens);
            setResults((prev) => prev.filter((item) => item.id !== userId));
            return `@${username} a été bloqué.`;
        }, 'Impossible de bloquer cet utilisateur.');
    }

    async function handleUnblock(userId: string, username: string): Promise<void>
    {
        if (busy)
            return;
        const ok = await confirmAction(
            `Débloquer @${username} ?`,
            'Tu lèves uniquement ton propre blocage (si cette personne t\'a aussi bloqué, son blocage reste actif).',
        );
        if (!ok)
            return;
        await runAction(async () =>
        {
            await unblockUser(apiUrl, userId, tokensRef.current, syncTokens);
            return `@${username} a été débloqué.`;
        }, 'Impossible de débloquer cet utilisateur.');
    }

    function handleSwitchTab(nextTab: FriendsSubTab)
    {
        setError('');
        setSuccess('');
        setTab(nextTab);
    }

    function renderSearchAction(user: PublicProfile)
    {
        const isFriend = overview.friends.some((f) => f.id === user.id);
        if (isFriend)
        {
            return (
                <View style={styles.badgeOk}>
                    <Text style={styles.badgeOkText}>Ami</Text>
                </View>
            );
        }

        const incomingReq = overview.incoming.find((r) => r.user.id === user.id);
        if (incomingReq)
        {
            return (
                <SimpleButton
                    title="Accepter"
                    onPress={() => handleAccept(incomingReq.id, user.username)}
                    disabled={busy}
                    compact
                />
            );
        }

        const outgoingReq = overview.outgoing.find((r) => r.user.id === user.id);
        if (outgoingReq)
        {
            return (
                <SimpleButton
                    title="Annuler"
                    onPress={() => handleCancelOutgoing(user.id, user.username)}
                    disabled={busy}
                    variant="outline"
                    compact
                />
            );
        }

        return (
            <SimpleButton
                title="Ajouter"
                onPress={() => handleAdd(user)}
                disabled={busy}
                compact
            />
        );
    }

    function renderSubTabContent()
    {
        if (loading)
            return <Text style={styles.emptyState}>Chargement...</Text>;

        if (tab === 'friends')
        {
            if (overview.friends.length === 0)
            {
                return (
                    <View style={styles.sectionCard}>
                        <Text style={styles.sectionTitle}>Mes amis</Text>
                        <Text style={styles.emptyState}>
                            Aucun ami pour le moment. Utilise l'onglet « Rechercher » pour ajouter quelqu'un !
                        </Text>
                        <View style={styles.homeActions}>
                            <SimpleButton title="Rechercher un ami" onPress={() => setTab('search')} compact />
                        </View>
                    </View>
                );
            }

            return (
                <View style={styles.sectionCard}>
                    <Text style={styles.sectionTitle}>Mes amis ({overview.friends.length})</Text>
                    <Text style={styles.sectionSub}>
                        Clique sur un ami pour consulter son profil complet (niveau Amis).
                    </Text>
                    {overview.friends.map((friend) =>
                    {
                        let subtitle = `@${friend.username}`;
                        if (friend.friendsInfo?.city)
                            subtitle = `@${friend.username} · ${friend.friendsInfo.city}`;
                        return (
                            <View key={friend.id} style={styles.listRow}>
                                <Pressable
                                    style={styles.userRowLeft}
                                    onPress={() => onViewUser(friend.id)}
                                >
                                    <UserAvatar
                                        username={friend.username}
                                        displayName={friend.displayName}
                                        avatarUrl={friend.avatarUrl}
                                        size="sm"
                                    />
                                    <View style={styles.listRowText}>
                                        <Text style={styles.listRowTitle}>
                                            {friend.displayName || friend.username}
                                        </Text>
                                        <Text style={styles.listRowSub}>{subtitle}</Text>
                                    </View>
                                </Pressable>
                                <View style={styles.rowActions}>
                                    <SimpleButton
                                        title="Retirer"
                                        onPress={() => handleUnfriend(friend.id, friend.username)}
                                        disabled={busy}
                                        variant="outline"
                                        compact
                                    />
                                    <SimpleButton
                                        title="Bloquer"
                                        onPress={() => handleBlock(friend.id, friend.username)}
                                        disabled={busy}
                                        variant="danger"
                                        compact
                                    />
                                </View>
                            </View>
                        );
                    })}
                </View>
            );
        }

        if (tab === 'requests')
        {
            let incomingBody = (
                <Text style={styles.emptyState}>Aucune demande reçue en attente.</Text>
            );
            if (overview.incoming.length > 0)
            {
                incomingBody = (
                    <View>
                        {overview.incoming.map((req) => (
                            <View key={req.id} style={styles.listRow}>
                                <Pressable
                                    style={styles.userRowLeft}
                                    onPress={() => onViewUser(req.user.id)}
                                >
                                    <UserAvatar
                                        username={req.user.username}
                                        displayName={req.user.displayName}
                                        avatarUrl={req.user.avatarUrl}
                                        size="sm"
                                    />
                                    <View style={styles.listRowText}>
                                        <Text style={styles.listRowTitle}>
                                            {req.user.displayName || req.user.username}
                                        </Text>
                                        <Text style={styles.listRowSub}>@{req.user.username}</Text>
                                    </View>
                                </Pressable>
                                <View style={styles.rowActions}>
                                    <SimpleButton
                                        title="Accepter"
                                        onPress={() => handleAccept(req.id, req.user.username)}
                                        disabled={busy}
                                        compact
                                    />
                                    <SimpleButton
                                        title="Refuser"
                                        onPress={() => handleReject(req.id, req.user.username)}
                                        disabled={busy}
                                        variant="outline"
                                        compact
                                    />
                                </View>
                            </View>
                        ))}
                    </View>
                );
            }

            let outgoingBody = (
                <Text style={styles.emptyState}>Aucune demande envoyée en attente.</Text>
            );
            if (overview.outgoing.length > 0)
            {
                outgoingBody = (
                    <View>
                        {overview.outgoing.map((req) => (
                            <View key={req.id} style={styles.listRow}>
                                <Pressable
                                    style={styles.userRowLeft}
                                    onPress={() => onViewUser(req.user.id)}
                                >
                                    <UserAvatar
                                        username={req.user.username}
                                        displayName={req.user.displayName}
                                        avatarUrl={req.user.avatarUrl}
                                        size="sm"
                                    />
                                    <View style={styles.listRowText}>
                                        <Text style={styles.listRowTitle}>
                                            {req.user.displayName || req.user.username}
                                        </Text>
                                        <Text style={styles.listRowSub}>@{req.user.username}</Text>
                                    </View>
                                </Pressable>
                                <SimpleButton
                                    title="Annuler"
                                    onPress={() => handleCancelOutgoing(req.user.id, req.user.username)}
                                    disabled={busy}
                                    variant="outline"
                                    compact
                                />
                            </View>
                        ))}
                    </View>
                );
            }

            return (
                <View style={styles.settingsWrap}>
                    <View style={styles.sectionCard}>
                        <Text style={styles.sectionTitle}>
                            Demandes reçues ({overview.incoming.length})
                        </Text>
                        <Text style={styles.sectionSub}>
                            Seul le profil public est visible tant que tu n'as pas accepté.
                        </Text>
                        {incomingBody}
                    </View>
                    <View style={styles.sectionCard}>
                        <Text style={styles.sectionTitle}>
                            Demandes envoyées ({overview.outgoing.length})
                        </Text>
                        {outgoingBody}
                    </View>
                </View>
            );
        }

        if (tab === 'search')
        {
            let resultsBody = (
                <Text style={styles.emptyState}>
                    Recherche par pseudo ou nom affiché (2 caractères minimum, jamais par email).
                </Text>
            );
            if (hasSearched && results.length === 0)
                resultsBody = <Text style={styles.emptyState}>Aucun utilisateur trouvé.</Text>;
            if (results.length > 0)
            {
                resultsBody = (
                    <View>
                        {results.map((user) => (
                            <View key={user.id} style={styles.listRow}>
                                <Pressable
                                    style={styles.userRowLeft}
                                    onPress={() => onViewUser(user.id)}
                                >
                                    <UserAvatar
                                        username={user.username}
                                        displayName={user.displayName}
                                        avatarUrl={user.avatarUrl}
                                        size="sm"
                                    />
                                    <View style={styles.listRowText}>
                                        <Text style={styles.listRowTitle}>
                                            {user.displayName || user.username}
                                        </Text>
                                        <Text style={styles.listRowSub}>@{user.username}</Text>
                                    </View>
                                </Pressable>
                                {renderSearchAction(user)}
                            </View>
                        ))}
                    </View>
                );
            }

            return (
                <View style={styles.sectionCard}>
                    <Text style={styles.sectionTitle}>Rechercher un utilisateur</Text>
                    <Text style={styles.sectionSub}>
                        Clique sur un résultat pour voir son profil public ou l'ajouter.
                    </Text>
                    <View style={styles.searchRow}>
                        <TextInput
                            style={styles.searchInput}
                            value={query}
                            onChangeText={setQuery}
                            placeholder="ex. alice_music"
                            placeholderTextColor="#9ca3af"
                            autoCapitalize="none"
                            returnKeyType="search"
                            onSubmitEditing={handleSearch}
                        />
                        <SimpleButton
                            title="Chercher"
                            onPress={handleSearch}
                            loading={searching}
                            compact
                        />
                    </View>
                    {resultsBody}
                </View>
            );
        }

        let blockedBody = <Text style={styles.emptyState}>Aucun utilisateur bloqué.</Text>;
        if (overview.blocked.length > 0)
        {
            blockedBody = (
                <View>
                    {overview.blocked.map((entry) => (
                        <View key={entry.id} style={styles.listRow}>
                            <View style={styles.userRowLeft}>
                                <UserAvatar
                                    username={entry.username}
                                    displayName={entry.displayName}
                                    avatarUrl={entry.avatarUrl}
                                    size="sm"
                                />
                                <View style={styles.listRowText}>
                                    <Text style={styles.listRowTitle}>
                                        {entry.displayName || entry.username}
                                    </Text>
                                    <Text style={styles.listRowSub}>@{entry.username}</Text>
                                </View>
                            </View>
                            <SimpleButton
                                title="Débloquer"
                                onPress={() => handleUnblock(entry.id, entry.username)}
                                disabled={busy}
                                variant="outline"
                                compact
                            />
                        </View>
                    ))}
                </View>
            );
        }

        return (
            <View style={styles.sectionCard}>
                <Text style={styles.sectionTitle}>
                    Utilisateurs bloqués ({overview.blocked.length})
                </Text>
                <Text style={styles.sectionSub}>
                    Chaque blocage est indépendant : débloquer ne retire jamais le blocage de l'autre personne.
                </Text>
                {blockedBody}
            </View>
        );
    }

    const tabs: Array<{ id: FriendsSubTab; label: string }> = [
        { id: 'friends', label: `Amis (${overview.friends.length})` },
        { id: 'requests', label: `Demandes (${overview.incoming.length})` },
        { id: 'search', label: 'Rechercher' },
        { id: 'blocked', label: `Bloqués (${overview.blocked.length})` },
    ];

    return (
        <View style={styles.settingsWrap}>
            <View style={styles.sectionCard}>
                <View style={styles.cardHeaderRow}>
                    <View style={styles.listRowText}>
                        <Text style={styles.title}>Amis</Text>
                        <Text style={styles.listRowSub}>
                            Gère tes amis, demandes, recherches et blocages.
                        </Text>
                    </View>
                    <SimpleButton
                        title="Actualiser"
                        onPress={() => void refreshAll(false)}
                        loading={refreshing}
                        disabled={busy || loading || refreshing}
                        variant="outline"
                        compact
                    />
                </View>
                <View style={styles.segmentRow}>
                    {tabs.map((item) =>
                    {
                        const active = tab === item.id;
                        return (
                            <Pressable
                                key={item.id}
                                style={[styles.segmentBtn, active && styles.segmentBtnActive]}
                                onPress={() => handleSwitchTab(item.id)}
                            >
                                <Text style={[styles.segmentText, active && styles.segmentTextActive]}>
                                    {item.label}
                                </Text>
                            </Pressable>
                        );
                    })}
                </View>
            </View>

            <AlertBanner kind="success" message={success} onDismiss={() => setSuccess('')} />
            <AlertBanner kind="error" message={error} onDismiss={() => setError('')} />

            {renderSubTabContent()}
        </View>
    );
}

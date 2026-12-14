/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   FriendsScreen.tsx                                  :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: adnen <adnen@student.42.fr>                +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/08 05:24:00 by adnen             #+#    #+#             */
/*   Updated: 2026/12/14 05:10:00 by adnen            ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import { Ionicons } from '@expo/vector-icons';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import {
    ActivityIndicator,
    Pressable,
    RefreshControl,
    ScrollView,
    Text,
    TextInput,
    useWindowDimensions,
    View,
    type ViewStyle,
} from 'react-native';
import { ApiError, type TokenPair } from '../api/client';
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
import { ChibiIcon } from '../components/ChibiIcon';
import { useConfirm } from '../components/ConfirmModal';
import { SimpleButton } from '../components/SimpleButton';
import { SkeletonCard } from '../components/Skeleton';
import { useToast } from '../components/ToastProvider';
import { UserAvatar } from '../components/UserAvatar';
import { COLORS, styles } from '../styles/styles';

export type FriendsSubTab = 'friends' | 'requests' | 'search' | 'blocked';

interface FriendsScreenProps
{
    apiUrl: string;
    tokens: TokenPair;
    initialNotice: string;
    activeTab: FriendsSubTab;
    searchQuery: string;
    onChangeTab: (next: FriendsSubTab) => void;
    onChangeSearchQuery: (next: string) => void;
    onCountsChange: (friendsCount: number, incomingCount: number) => void;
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
    activeTab,
    searchQuery,
    onChangeTab,
    onChangeSearchQuery,
    onCountsChange,
    onTokensRefreshed,
    onSessionExpired,
    onViewUser,
}: FriendsScreenProps)
{
    const { showToast } = useToast();
    const { confirm } = useConfirm();
    const { width } = useWindowDimensions();
    const isNarrow = width < 480;

    const tokensRef = useRef<TokenPair>(tokens);
    tokensRef.current = tokens;
    const searchSeqRef = useRef(0);
    const refreshSeqRef = useRef(0);
    const mountedRef = useRef(true);

    const [overview, setOverview] = useState<FriendsOverview>(EMPTY_OVERVIEW);
    const [results, setResults] = useState<PublicProfile[]>([]);
    const [hasSearched, setHasSearched] = useState(false);
    const [searching, setSearching] = useState(false);
    const [searchFocused, setSearchFocused] = useState(false);
    const [refreshing, setRefreshing] = useState(false);
    const [loading, setLoading] = useState(true);
    const [busyKey, setBusyKey] = useState<string | null>(null);
    const [error, setError] = useState('');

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
            showToast(initialNotice, 'success');
    }, [initialNotice]);

    async function syncTokens(next: TokenPair): Promise<void>
    {
        tokensRef.current = next;
        await onTokensRefreshed(next);
    }

    async function handleError(err: unknown, fallback: string, useToastOnly = false): Promise<void>
    {
        if (!mountedRef.current)
            return;
        if (err instanceof ApiError && err.status === 401)
        {
            await onSessionExpired();
            return;
        }
        let msg = fallback;
        if (err instanceof Error)
            msg = err.message;
        if (useToastOnly)
            showToast(msg, 'error');
        else
            setError(msg);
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
            setError('');
            onCountsChange(data.friends.length, data.incoming.length);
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
    }, [apiUrl]);

    async function runSearch(raw: string): Promise<void>
    {
        const trimmed = raw.trim();
        if (trimmed.length < 2)
        {
            searchSeqRef.current += 1;
            setResults([]);
            setHasSearched(false);
            setSearching(false);
            return;
        }
        if (trimmed.length > 50)
        {
            showToast('La recherche ne peut pas dépasser 50 caractères.', 'error');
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
                await handleError(err, 'Erreur pendant la recherche.', true);
        }
        finally
        {
            if (mountedRef.current && seq === searchSeqRef.current)
                setSearching(false);
        }
    }

    // Recherche en direct avec debounce 300 ms dès 2 caractères
    useEffect(() =>
    {
        if (activeTab !== 'search')
            return undefined;
        const trimmed = searchQuery.trim();
        if (trimmed.length < 2)
        {
            searchSeqRef.current += 1;
            setResults([]);
            setHasSearched(false);
            setSearching(false);
            return undefined;
        }
        const timer = setTimeout(() =>
        {
            void runSearch(trimmed);
        }, 300);
        return () => clearTimeout(timer);
    }, [searchQuery, activeTab]);

    async function runAction(
        key: string,
        action: () => Promise<string>,
        fallbackError: string,
    ): Promise<void>
    {
        if (busyKey !== null)
            return;
        setBusyKey(key);
        try
        {
            const msg = await action();
            const refreshed = await refreshAll(false);
            if (refreshed && mountedRef.current)
                showToast(msg, 'success');
        }
        catch (err)
        {
            await handleError(err, fallbackError, true);
        }
        finally
        {
            if (mountedRef.current)
                setBusyKey(null);
        }
    }

    async function handleAdd(user: PublicProfile): Promise<void>
    {
        await runAction(`add-${user.id}`, async () =>
        {
            const res = await sendFriendRequest(apiUrl, user.id, tokensRef.current, syncTokens);
            if (res.status === 'ACCEPTED')
                return `Vous êtes maintenant amis avec @${user.username} !`;
            return `Demande envoyée à @${user.username}.`;
        }, 'Impossible d\'envoyer la demande.');
    }

    async function handleAccept(requestId: string, username: string): Promise<void>
    {
        await runAction(`accept-${requestId}`, async () =>
        {
            await acceptFriendRequest(apiUrl, requestId, tokensRef.current, syncTokens);
            return `@${username} est maintenant dans tes amis !`;
        }, 'Impossible d\'accepter la demande.');
    }

    async function handleReject(requestId: string, username: string): Promise<void>
    {
        if (busyKey !== null)
            return;
        const ok = await confirm({
            title: `Refuser @${username} ?`,
            message: 'Cette personne ne pourra pas te renvoyer de demande pendant 24 h.',
            confirmLabel: 'Refuser',
            destructive: true,
        });
        if (!ok)
            return;
        await runAction(`reject-${requestId}`, async () =>
        {
            await rejectFriendRequest(apiUrl, requestId, tokensRef.current, syncTokens);
            return `Demande de @${username} refusée (cooldown 24 h).`;
        }, 'Impossible de refuser la demande.');
    }

    async function handleCancelOutgoing(userId: string, username: string): Promise<void>
    {
        await runAction(`cancel-${userId}`, async () =>
        {
            await removeFriend(apiUrl, userId, tokensRef.current, syncTokens);
            return `Demande vers @${username} annulée.`;
        }, 'Impossible d\'annuler la demande.');
    }

    async function handleUnfriend(userId: string, username: string): Promise<void>
    {
        if (busyKey !== null)
            return;
        const ok = await confirm({
            title: `Retirer @${username} ?`,
            message: 'Cette personne n\'aura plus accès à tes informations réservées aux amis.',
            confirmLabel: 'Retirer',
            destructive: true,
        });
        if (!ok)
            return;
        await runAction(`remove-${userId}`, async () =>
        {
            await removeFriend(apiUrl, userId, tokensRef.current, syncTokens);
            return `@${username} retiré de tes amis.`;
        }, 'Impossible de retirer cet ami.');
    }

    async function handleBlock(userId: string, username: string): Promise<void>
    {
        if (busyKey !== null)
            return;
        const ok = await confirm({
            title: `Bloquer @${username} ?`,
            message: 'Votre amitié sera supprimée et vous ne pourrez plus voir vos profils ni vous envoyer de demandes.',
            confirmLabel: `Bloquer @${username}`,
            destructive: true,
        });
        if (!ok)
            return;
        await runAction(`block-${userId}`, async () =>
        {
            await blockUser(apiUrl, userId, tokensRef.current, syncTokens);
            setResults((prev) => prev.filter((item) => item.id !== userId));
            return `@${username} a été bloqué.`;
        }, 'Impossible de bloquer cet utilisateur.');
    }

    async function handleUnblock(userId: string, username: string): Promise<void>
    {
        if (busyKey !== null)
            return;
        const ok = await confirm({
            title: `Débloquer @${username} ?`,
            message: 'Tu lèves uniquement ton propre blocage (si cette personne t\'a aussi bloqué, son blocage reste actif).',
            confirmLabel: 'Débloquer',
            destructive: false,
        });
        if (!ok)
            return;
        await runAction(`unblock-${userId}`, async () =>
        {
            await unblockUser(apiUrl, userId, tokensRef.current, syncTokens);
            return `@${username} a été débloqué.`;
        }, 'Impossible de débloquer cet utilisateur.');
    }

    function renderSearchAction(user: PublicProfile)
    {
        const isFriend = overview.friends.some((f) => f.id === user.id);
        if (isFriend)
        {
            return (
                <View
                    style={[
                        styles.badgePill,
                        { backgroundColor: COLORS.successBg, borderColor: COLORS.successBorder },
                    ]}
                >
                    <Ionicons name="checkmark" size={14} color={COLORS.successText} />
                    <Text style={[styles.badgePillText, { color: COLORS.successText }]}>Ami</Text>
                </View>
            );
        }

        const incomingReq = overview.incoming.find((r) => r.user.id === user.id);
        if (incomingReq)
        {
            return (
                <SimpleButton
                    title="Accepter"
                    icon="checkmark"
                    onPress={() => void handleAccept(incomingReq.id, user.username)}
                    loading={busyKey === `accept-${incomingReq.id}`}
                    disabled={busyKey !== null}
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
                    onPress={() => void handleCancelOutgoing(user.id, user.username)}
                    loading={busyKey === `cancel-${user.id}`}
                    disabled={busyKey !== null}
                    variant="outline"
                    compact
                />
            );
        }

        return (
            <SimpleButton
                title="Ajouter"
                icon="person-add-outline"
                onPress={() => void handleAdd(user)}
                loading={busyKey === `add-${user.id}`}
                disabled={busyKey !== null}
                compact
            />
        );
    }

    function renderEmpty(icon: keyof typeof Ionicons.glyphMap, title: string, subtitle: string, cta?: ReactNode)
    {
        return (
            <View style={styles.emptyStateBox}>
                <Ionicons name={icon} size={34} color={COLORS.textMuted} />
                <Text style={styles.emptyStateTitle}>{title}</Text>
                <Text style={styles.emptyStateSub}>{subtitle}</Text>
                {cta && <View style={{ marginTop: 8 }}>{cta}</View>}
            </View>
        );
    }

    function renderSubTabContent()
    {
        if (loading)
        {
            return (
                <View style={styles.settingsWrap}>
                    <SkeletonCard />
                    <SkeletonCard />
                </View>
            );
        }

        let rowContainer: ViewStyle = styles.listRow;
        if (isNarrow)
            rowContainer = styles.listRowStack;

        if (activeTab === 'friends')
        {
            return (
                <View style={styles.sectionCard}>
                    <View style={styles.sectionHeaderRow}>
                        <View style={styles.sectionTitleRow}>
                            <Ionicons name="people-outline" size={18} color={COLORS.accent} />
                            <Text style={styles.sectionTitle}>
                                Mes amis ({overview.friends.length})
                            </Text>
                        </View>
                    </View>
                    <Text style={styles.sectionSub}>
                        Clique sur un ami pour consulter son profil complet (ville, goûts musicaux...).
                    </Text>

                    {overview.friends.length === 0 && renderEmpty(
                        'people-outline',
                        'Aucun ami pour l\'instant',
                        'Recherche un pseudo pour commencer à créer ton crew Music Room.',
                        <SimpleButton
                            title="Rechercher des amis"
                            icon="search"
                            onPress={() => onChangeTab('search')}
                            compact
                        />,
                    )}

                    {overview.friends.map((friend) =>
                    {
                        let meta = `@${friend.username}`;
                        if (friend.friendsInfo?.city)
                            meta = `${meta} · ${friend.friendsInfo.city}`;
                        return (
                            <View key={friend.id} style={rowContainer}>
                                <Pressable
                                    style={styles.userRowLeft}
                                    onPress={() => onViewUser(friend.id)}
                                    accessibilityRole="button"
                                >
                                    <UserAvatar
                                        username={friend.username}
                                        displayName={friend.displayName}
                                        avatarUrl={friend.avatarUrl}
                                        size="sm"
                                    />
                                    <View style={styles.listRowText}>
                                        <Text style={styles.listRowTitle} numberOfLines={1}>
                                            {friend.displayName || friend.username}
                                        </Text>
                                        <Text style={styles.listRowSub} numberOfLines={1}>
                                            {meta}
                                        </Text>
                                    </View>
                                </Pressable>
                                <View style={styles.rowActions}>
                                    <SimpleButton
                                        title="Profil"
                                        onPress={() => onViewUser(friend.id)}
                                        variant="outline"
                                        compact
                                    />
                                    <SimpleButton
                                        title="Retirer"
                                        onPress={() => void handleUnfriend(friend.id, friend.username)}
                                        loading={busyKey === `remove-${friend.id}`}
                                        disabled={busyKey !== null}
                                        variant="outline"
                                        compact
                                    />
                                    <SimpleButton
                                        title="Bloquer"
                                        onPress={() => void handleBlock(friend.id, friend.username)}
                                        loading={busyKey === `block-${friend.id}`}
                                        disabled={busyKey !== null}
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

        if (activeTab === 'requests')
        {
            return (
                <View style={styles.settingsWrap}>
                    <View style={styles.sectionCard}>
                        <View style={styles.sectionHeaderRow}>
                            <View style={styles.sectionTitleRow}>
                                <Ionicons name="mail-unread-outline" size={18} color={COLORS.accent} />
                                <Text style={styles.sectionTitle}>
                                    Demandes reçues ({overview.incoming.length})
                                </Text>
                            </View>
                        </View>
                        <Text style={styles.sectionSub}>
                            Accepte une invitation ou refuse-la (cooldown 24 h côté expéditeur).
                        </Text>

                        {overview.incoming.length === 0 && renderEmpty(
                            'mail-open-outline',
                            'Aucune demande reçue',
                            'Les nouvelles invitations apparaîtront ici avec une pastille dans la barre.',
                        )}

                        {overview.incoming.map((req) => (
                            <View key={req.id} style={rowContainer}>
                                <Pressable
                                    style={styles.userRowLeft}
                                    onPress={() => onViewUser(req.user.id)}
                                    accessibilityRole="button"
                                >
                                    <UserAvatar
                                        username={req.user.username}
                                        displayName={req.user.displayName}
                                        avatarUrl={req.user.avatarUrl}
                                        size="sm"
                                    />
                                    <View style={styles.listRowText}>
                                        <Text style={styles.listRowTitle} numberOfLines={1}>
                                            {req.user.displayName || req.user.username}
                                        </Text>
                                        <Text style={styles.listRowSub} numberOfLines={1}>
                                            @{req.user.username}
                                        </Text>
                                    </View>
                                </Pressable>
                                <View style={styles.rowActions}>
                                    <SimpleButton
                                        title="Accepter"
                                        icon="checkmark"
                                        onPress={() => void handleAccept(req.id, req.user.username)}
                                        loading={busyKey === `accept-${req.id}`}
                                        disabled={busyKey !== null}
                                        compact
                                    />
                                    <SimpleButton
                                        title="Refuser"
                                        onPress={() => void handleReject(req.id, req.user.username)}
                                        loading={busyKey === `reject-${req.id}`}
                                        disabled={busyKey !== null}
                                        variant="outline"
                                        compact
                                    />
                                </View>
                            </View>
                        ))}
                    </View>

                    <View style={styles.sectionCard}>
                        <View style={styles.sectionHeaderRow}>
                            <View style={styles.sectionTitleRow}>
                                <Ionicons name="paper-plane-outline" size={18} color={COLORS.accent} />
                                <Text style={styles.sectionTitle}>
                                    Demandes envoyées ({overview.outgoing.length})
                                </Text>
                            </View>
                        </View>
                        <Text style={styles.sectionSub}>En attente de réponse.</Text>

                        {overview.outgoing.length === 0 && renderEmpty(
                            'paper-plane-outline',
                            'Aucune demande en attente',
                            'Tes invitations envoyées s\'affichent ici jusqu\'à acceptation.',
                        )}

                        {overview.outgoing.map((req) => (
                            <View key={req.id} style={rowContainer}>
                                <Pressable
                                    style={styles.userRowLeft}
                                    onPress={() => onViewUser(req.user.id)}
                                    accessibilityRole="button"
                                >
                                    <UserAvatar
                                        username={req.user.username}
                                        displayName={req.user.displayName}
                                        avatarUrl={req.user.avatarUrl}
                                        size="sm"
                                    />
                                    <View style={styles.listRowText}>
                                        <Text style={styles.listRowTitle} numberOfLines={1}>
                                            {req.user.displayName || req.user.username}
                                        </Text>
                                        <Text style={styles.listRowSub} numberOfLines={1}>
                                            @{req.user.username}
                                        </Text>
                                    </View>
                                </Pressable>
                                <SimpleButton
                                    title="Annuler"
                                    onPress={() => void handleCancelOutgoing(req.user.id, req.user.username)}
                                    loading={busyKey === `cancel-${req.user.id}`}
                                    disabled={busyKey !== null}
                                    variant="outline"
                                    compact
                                />
                            </View>
                        ))}
                    </View>
                </View>
            );
        }

        if (activeTab === 'search')
        {
            let searchBorder = COLORS.inputBorder;
            if (searchFocused)
                searchBorder = COLORS.inputFocus;

            const trimmedLen = searchQuery.trim().length;

            return (
                <View style={styles.sectionCard}>
                    <View style={styles.sectionHeaderRow}>
                        <View style={styles.sectionTitleRow}>
                            <Ionicons name="search-outline" size={18} color={COLORS.accent} />
                            <Text style={styles.sectionTitle}>Rechercher des utilisateurs</Text>
                        </View>
                    </View>
                    <Text style={styles.sectionSub}>
                        Recherche instantanée par pseudo ou nom affiché (jamais par email).
                    </Text>

                    <View style={[styles.searchBox, { borderColor: searchBorder }]}>
                        <Ionicons name="search" size={18} color={COLORS.textMuted} />
                        <TextInput
                            style={styles.searchInput}
                            value={searchQuery}
                            onChangeText={onChangeSearchQuery}
                            placeholder="Tape un pseudo (ex: alice, bob)..."
                            placeholderTextColor={COLORS.placeholder}
                            autoCapitalize="none"
                            returnKeyType="search"
                            onSubmitEditing={() => void runSearch(searchQuery)}
                            onFocus={() => setSearchFocused(true)}
                            onBlur={() => setSearchFocused(false)}
                            accessibilityLabel="Rechercher un utilisateur"
                        />
                        {searching && <ActivityIndicator size="small" color={COLORS.accent} />}
                        {!searching && searchQuery.length > 0 && (
                            <Pressable
                                onPress={() => onChangeSearchQuery('')}
                                hitSlop={8}
                                accessibilityRole="button"
                                accessibilityLabel="Effacer la recherche"
                            >
                                <Ionicons name="close-circle" size={20} color={COLORS.textMuted} />
                            </Pressable>
                        )}
                    </View>

                    {trimmedLen === 1 && (
                        <Text style={[styles.infoLabel, { marginBottom: 8 }]}>
                            Tape encore 1 caractère pour lancer la recherche...
                        </Text>
                    )}

                    {hasSearched && !searching && results.length === 0 && renderEmpty(
                        'search-outline',
                        'Aucun résultat',
                        `Aucun compte vérifié trouvé pour « ${searchQuery.trim()} ».`,
                    )}

                    {results.map((user) => (
                        <View key={user.id} style={rowContainer}>
                            <Pressable
                                style={styles.userRowLeft}
                                onPress={() => onViewUser(user.id)}
                                accessibilityRole="button"
                            >
                                <UserAvatar
                                    username={user.username}
                                    displayName={user.displayName}
                                    avatarUrl={user.avatarUrl}
                                    size="sm"
                                />
                                <View style={styles.listRowText}>
                                    <Text style={styles.listRowTitle} numberOfLines={1}>
                                        {user.displayName || user.username}
                                    </Text>
                                    <Text style={styles.listRowSub} numberOfLines={1}>
                                        @{user.username}
                                    </Text>
                                </View>
                            </Pressable>
                            <View style={styles.rowActions}>
                                {renderSearchAction(user)}
                                <SimpleButton
                                    title="Bloquer"
                                    onPress={() => void handleBlock(user.id, user.username)}
                                    loading={busyKey === `block-${user.id}`}
                                    disabled={busyKey !== null}
                                    variant="danger"
                                    compact
                                />
                            </View>
                        </View>
                    ))}
                </View>
            );
        }

        return (
            <View style={styles.sectionCard}>
                <View style={styles.sectionHeaderRow}>
                    <View style={styles.sectionTitleRow}>
                        <Ionicons name="ban-outline" size={18} color={COLORS.danger} />
                        <Text style={styles.sectionTitle}>
                            Utilisateurs bloqués ({overview.blocked.length})
                        </Text>
                    </View>
                </View>
                <Text style={styles.sectionSub}>
                    Blocage indépendant : débloquer lève uniquement ton propre blocage.
                </Text>

                {overview.blocked.length === 0 && renderEmpty(
                    'shield-checkmark-outline',
                    'Aucun utilisateur bloqué',
                    'Ta liste de blocage est vide.',
                )}

                {overview.blocked.map((item) => (
                    <View key={item.id} style={rowContainer}>
                        <View style={styles.userRowLeft}>
                            <UserAvatar
                                username={item.username}
                                displayName={item.displayName}
                                avatarUrl={item.avatarUrl}
                                size="sm"
                            />
                            <View style={styles.listRowText}>
                                <Text style={styles.listRowTitle} numberOfLines={1}>
                                    {item.displayName || item.username}
                                </Text>
                                <Text style={styles.listRowSub} numberOfLines={1}>
                                    @{item.username}
                                </Text>
                            </View>
                        </View>
                        <SimpleButton
                            title="Débloquer"
                            onPress={() => void handleUnblock(item.id, item.username)}
                            loading={busyKey === `unblock-${item.id}`}
                            disabled={busyKey !== null}
                            variant="outline"
                            compact
                        />
                    </View>
                ))}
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
        <ScrollView
            key="friends"
            style={styles.pageScroll}
            contentContainerStyle={styles.pageScrollContent}
            keyboardShouldPersistTaps="handled"
            refreshControl={(
                <RefreshControl
                    refreshing={refreshing}
                    onRefresh={() => void refreshAll(false)}
                    tintColor={COLORS.accent}
                />
            )}
        >
            <View style={styles.settingsWrap}>
                <View style={styles.sectionCard}>
                    <View style={styles.sectionHeaderRow}>
                        <View style={styles.userRowLeft}>
                            <ChibiIcon name="friends" variant="card" active />
                            <View style={styles.listRowText}>
                                <Text style={[styles.title, { marginBottom: 2 }]}>Amis</Text>
                                <Text style={styles.listRowSub}>
                                    Gère ton réseau, tes demandes et tes blocages.
                                </Text>
                            </View>
                        </View>
                        <SimpleButton
                            title="Actualiser"
                            icon="refresh"
                            onPress={() => void refreshAll(false)}
                            loading={refreshing}
                            disabled={busyKey !== null || loading || refreshing}
                            variant="outline"
                            compact
                        />
                    </View>

                    <View style={styles.segmentRow}>
                        {tabs.map((item) =>
                        {
                            const active = activeTab === item.id;
                            let bg = COLORS.surfaceSubtle;
                            let border = COLORS.border;
                            let textColor = COLORS.textSecondary;
                            if (active)
                            {
                                bg = COLORS.accent;
                                border = COLORS.accent;
                                textColor = '#FFFFFF';
                            }
                            return (
                                <Pressable
                                    key={item.id}
                                    onPress={() =>
                                    {
                                        setError('');
                                        onChangeTab(item.id);
                                    }}
                                    accessibilityRole="tab"
                                    accessibilityState={{ selected: active }}
                                    style={[
                                        styles.segmentBtn,
                                        { backgroundColor: bg, borderColor: border },
                                    ]}
                                >
                                    <Text style={[styles.segmentText, { color: textColor }]}>
                                        {item.label}
                                    </Text>
                                </Pressable>
                            );
                        })}
                    </View>
                </View>

                <AlertBanner kind="error" message={error} onDismiss={() => setError('')} />
                {renderSubTabContent()}
            </View>
        </ScrollView>
    );
}

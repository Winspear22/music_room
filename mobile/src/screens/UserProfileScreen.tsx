/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   UserProfileScreen.tsx                              :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: adnen <adnen@student.42.fr>                +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/08 05:24:00 by adnen             #+#    #+#             */
/*   Updated: 2026/12/14 05:10:00 by adnen            ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import { Ionicons } from '@expo/vector-icons';
import { useEffect, useRef, useState } from 'react';
import { RefreshControl, ScrollView, Text, View } from 'react-native';
import { ApiError, type TokenPair } from '../api/client';
import {
    acceptFriendRequest,
    blockUser,
    getUserProfile,
    loadFriendsOverview,
    type PublicProfile,
    rejectFriendRequest,
    removeFriend,
    sendFriendRequest,
} from '../api/friends';
import { AlertBanner } from '../components/AlertBanner';
import { useConfirm } from '../components/ConfirmModal';
import { SimpleButton } from '../components/SimpleButton';
import { SkeletonCard } from '../components/Skeleton';
import { useToast } from '../components/ToastProvider';
import { UserAvatar } from '../components/UserAvatar';
import { COLORS, styles } from '../styles/styles';

type RelationState = 'friend' | 'incoming' | 'outgoing' | 'none';

interface UserProfileScreenProps
{
    apiUrl: string;
    userId: string;
    tokens: TokenPair;
    onTokensRefreshed: (next: TokenPair) => Promise<void>;
    onSessionExpired: () => Promise<void>;
    onBack: (notice?: string) => void;
    onGoMyProfile: () => void;
}

function formatMemberSince(iso?: string): string
{
    if (!iso)
        return '';
    const date = new Date(iso);
    if (Number.isNaN(date.getTime()))
        return '';
    try
    {
        return `Membre depuis ${date.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })}`;
    }
    catch
    {
        return '';
    }
}

export function UserProfileScreen({
    apiUrl,
    userId,
    tokens,
    onTokensRefreshed,
    onSessionExpired,
    onBack,
    onGoMyProfile,
}: UserProfileScreenProps)
{
    const { showToast } = useToast();
    const { confirm } = useConfirm();
    const tokensRef = useRef<TokenPair>(tokens);
    tokensRef.current = tokens;
    const loadSeqRef = useRef(0);
    const mountedRef = useRef(true);

    const [profile, setProfile] = useState<PublicProfile | null>(null);
    const [relation, setRelation] = useState<RelationState>('none');
    const [isSelf, setIsSelf] = useState(false);
    const [incomingRequestId, setIncomingRequestId] = useState<string | null>(null);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');

    useEffect(() =>
    {
        mountedRef.current = true;
        return () =>
        {
            mountedRef.current = false;
        };
    }, []);

    async function syncTokens(next: TokenPair): Promise<void>
    {
        tokensRef.current = next;
        await onTokensRefreshed(next);
    }

    async function loadAll(mode: 'initial' | 'pull' | 'silent' = 'silent'): Promise<boolean>
    {
        const seq = loadSeqRef.current + 1;
        loadSeqRef.current = seq;
        if (mode === 'initial')
            setLoading(true);
        if (mode === 'pull')
            setRefreshing(true);
        try
        {
            const data = await getUserProfile(apiUrl, userId, tokensRef.current, syncTokens);
            if (!mountedRef.current || seq !== loadSeqRef.current)
                return false;

            if (typeof data.email === 'string' && data.email.length > 0)
            {
                setProfile(data);
                setIsSelf(true);
                setRelation('none');
                setIncomingRequestId(null);
                setError('');
                return true;
            }

            const overview = await loadFriendsOverview(apiUrl, tokensRef.current, syncTokens);
            if (!mountedRef.current || seq !== loadSeqRef.current)
                return false;

            setIsSelf(false);
            setProfile(data);
            setError('');

            const isFriend = overview.friends.some((f) => f.id === userId);
            const incoming = overview.incoming.find((r) => r.user.id === userId);
            const outgoing = overview.outgoing.find((r) => r.user.id === userId);

            if (isFriend)
            {
                setRelation('friend');
                setIncomingRequestId(null);
            }
            else if (incoming)
            {
                setRelation('incoming');
                setIncomingRequestId(incoming.id);
            }
            else if (outgoing)
            {
                setRelation('outgoing');
                setIncomingRequestId(null);
            }
            else
            {
                setRelation('none');
                setIncomingRequestId(null);
            }
            return true;
        }
        catch (err)
        {
            if (!mountedRef.current || seq !== loadSeqRef.current)
                return false;
            if (err instanceof ApiError && err.status === 401)
            {
                await onSessionExpired();
                return false;
            }
            if (err instanceof ApiError && err.status === 404)
            {
                setProfile(null);
                setError('Utilisateur introuvable ou inaccessible.');
                return false;
            }
            if (err instanceof Error)
                setError(err.message);
            else
                setError('Impossible de charger ce profil.');
            return false;
        }
        finally
        {
            if (mountedRef.current && seq === loadSeqRef.current)
            {
                if (mode === 'initial')
                    setLoading(false);
                if (mode === 'pull')
                    setRefreshing(false);
            }
        }
    }

    useEffect(() =>
    {
        setError('');
        void loadAll('initial');
    }, [userId]);

    async function runAction(action: () => Promise<string>, fallback: string): Promise<void>
    {
        if (busy)
            return;
        setBusy(true);
        try
        {
            const msg = await action();
            const refreshed = await loadAll('silent');
            if (refreshed && mountedRef.current)
                showToast(msg, 'success');
        }
        catch (err)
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
            showToast(msg, 'error');
        }
        finally
        {
            if (mountedRef.current)
                setBusy(false);
        }
    }

    async function handleAdd(): Promise<void>
    {
        await runAction(async () =>
        {
            const res = await sendFriendRequest(apiUrl, userId, tokensRef.current, syncTokens);
            if (res.status === 'ACCEPTED')
                return 'Vous êtes maintenant amis ! Ses infos Amis sont débloquées.';
            return 'Demande d\'ami envoyée.';
        }, 'Impossible d\'envoyer la demande.');
    }

    async function handleAccept(): Promise<void>
    {
        if (!incomingRequestId)
            return;
        await runAction(async () =>
        {
            await acceptFriendRequest(apiUrl, incomingRequestId, tokensRef.current, syncTokens);
            return 'Demande acceptée ! Ses infos Amis sont maintenant visibles.';
        }, 'Impossible d\'accepter la demande.');
    }

    async function handleReject(): Promise<void>
    {
        if (busy || !incomingRequestId)
            return;
        const ok = await confirm({
            title: 'Refuser cette demande ?',
            message: 'Cet utilisateur ne pourra pas te renvoyer de demande pendant 24 h.',
            confirmLabel: 'Refuser',
            destructive: true,
        });
        if (!ok)
            return;
        await runAction(async () =>
        {
            await rejectFriendRequest(apiUrl, incomingRequestId, tokensRef.current, syncTokens);
            return 'Demande refusée (cooldown 24 h).';
        }, 'Impossible de refuser la demande.');
    }

    async function handleRemove(): Promise<void>
    {
        if (busy)
            return;
        if (relation === 'friend')
        {
            const ok = await confirm({
                title: 'Retirer cet ami ?',
                message: 'Tu ne verras plus ses informations réservées aux amis.',
                confirmLabel: 'Retirer',
                destructive: true,
            });
            if (!ok)
                return;
        }
        await runAction(async () =>
        {
            await removeFriend(apiUrl, userId, tokensRef.current, syncTokens);
            if (relation === 'outgoing')
                return 'Demande annulée.';
            return 'Ami retiré.';
        }, 'Action impossible.');
    }

    async function handleBlock(): Promise<void>
    {
        if (busy || !profile)
            return;
        const ok = await confirm({
            title: `Bloquer @${profile.username} ?`,
            message: 'Votre amitié sera supprimée et ce profil ne sera plus visible.',
            confirmLabel: `Bloquer @${profile.username}`,
            destructive: true,
        });
        if (!ok)
            return;

        setBusy(true);
        try
        {
            await blockUser(apiUrl, userId, tokensRef.current, syncTokens);
            onBack(`@${profile.username} a été bloqué.`);
        }
        catch (err)
        {
            if (!mountedRef.current)
                return;
            if (err instanceof ApiError && err.status === 401)
            {
                await onSessionExpired();
                return;
            }
            let msg = 'Impossible de bloquer cet utilisateur.';
            if (err instanceof Error)
                msg = err.message;
            showToast(msg, 'error');
        }
        finally
        {
            if (mountedRef.current)
                setBusy(false);
        }
    }

    function renderValueRow(label: string, value: string | null | undefined)
    {
        let content = <Text style={styles.valueEmpty}>Non renseigné</Text>;
        if (value && value.trim() !== '')
            content = <Text style={styles.valueText}>{value}</Text>;
        return (
            <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>{label}</Text>
                {content}
            </View>
        );
    }

    function renderTagRow(label: string, items: string[] | undefined)
    {
        const list = items ?? [];
        let content = <Text style={styles.valueEmpty}>Non renseigné</Text>;
        if (list.length > 0)
        {
            content = (
                <View style={styles.chipList}>
                    {list.map((tag, index) => (
                        <View key={`${tag}-${index}`} style={styles.chip}>
                            <Text style={styles.chipText}>{tag}</Text>
                        </View>
                    ))}
                </View>
            );
        }
        return (
            <View style={styles.infoRow}>
                <Text style={styles.infoLabel}>{label}</Text>
                {content}
            </View>
        );
    }

    if (loading)
    {
        return (
            <ScrollView style={styles.pageScroll} contentContainerStyle={styles.pageScrollContent}>
                <View style={styles.settingsWrap}>
                    <SkeletonCard />
                    <SkeletonCard />
                </View>
            </ScrollView>
        );
    }

    if (!profile)
    {
        return (
            <ScrollView style={styles.pageScroll} contentContainerStyle={styles.pageScrollContent}>
                <View style={styles.settingsWrap}>
                    <View style={styles.sectionCard}>
                        <AlertBanner kind="error" message={error} onDismiss={() => setError('')} />
                        <View style={styles.actionsWrap}>
                            <SimpleButton
                                title="Réessayer"
                                icon="refresh"
                                onPress={() => void loadAll('initial')}
                                compact
                            />
                            <SimpleButton
                                title="Retour aux amis"
                                icon="arrow-back"
                                onPress={() => onBack()}
                                variant="outline"
                                compact
                            />
                        </View>
                    </View>
                </View>
            </ScrollView>
        );
    }

    let badgeBg = COLORS.surfaceSubtle;
    let badgeBorder = COLORS.border;
    let badgeColor = COLORS.textSecondary;
    let badgeLabel = 'Public';
    if (isSelf)
    {
        badgeBg = COLORS.successBg;
        badgeBorder = COLORS.successBorder;
        badgeColor = COLORS.successText;
        badgeLabel = 'Ton profil';
    }
    else if (relation === 'friend')
    {
        badgeBg = COLORS.successBg;
        badgeBorder = COLORS.successBorder;
        badgeColor = COLORS.successText;
        badgeLabel = 'Ami';
    }
    else if (relation === 'incoming')
    {
        badgeBg = COLORS.warningBg;
        badgeBorder = COLORS.warningBorder;
        badgeColor = COLORS.warningText;
        badgeLabel = 'Demande reçue';
    }
    else if (relation === 'outgoing')
    {
        badgeLabel = 'Demande envoyée';
    }

    let primaryActions = (
        <SimpleButton
            title="Ajouter en ami"
            icon="person-add-outline"
            onPress={() => void handleAdd()}
            loading={busy}
            compact
        />
    );
    if (relation === 'friend')
    {
        primaryActions = (
            <SimpleButton
                title="Retirer des amis"
                icon="person-remove-outline"
                onPress={() => void handleRemove()}
                loading={busy}
                variant="outline"
                compact
            />
        );
    }
    if (relation === 'outgoing')
    {
        primaryActions = (
            <SimpleButton
                title="Annuler la demande"
                onPress={() => void handleRemove()}
                loading={busy}
                variant="outline"
                compact
            />
        );
    }
    if (relation === 'incoming')
    {
        primaryActions = (
            <View style={styles.rowActions}>
                <SimpleButton
                    title="Accepter"
                    icon="checkmark"
                    onPress={() => void handleAccept()}
                    loading={busy}
                    compact
                />
                <SimpleButton
                    title="Refuser"
                    onPress={() => void handleReject()}
                    disabled={busy}
                    variant="outline"
                    compact
                />
            </View>
        );
    }

    const memberSince = formatMemberSince(profile.createdAt);

    return (
        <ScrollView
            key={`user-${userId}`}
            style={styles.pageScroll}
            contentContainerStyle={styles.pageScrollContent}
            keyboardShouldPersistTaps="handled"
            refreshControl={(
                <RefreshControl
                    refreshing={refreshing}
                    onRefresh={() => void loadAll('pull')}
                    tintColor={COLORS.accent}
                />
            )}
        >
            <View style={styles.settingsWrap}>
                <View style={styles.backRow}>
                    <SimpleButton
                        title="Retour aux amis"
                        icon="arrow-back"
                        onPress={() => onBack()}
                        variant="outline"
                        compact
                    />
                </View>

                <AlertBanner kind="error" message={error} onDismiss={() => setError('')} />

                <View style={styles.sectionCard}>
                    <View style={styles.profileHeader}>
                        <UserAvatar
                            username={profile.username}
                            displayName={profile.displayName}
                            avatarUrl={profile.avatarUrl}
                            size="lg"
                        />
                        <View style={styles.profileMeta}>
                            <Text style={styles.profileName} numberOfLines={1}>
                                {profile.displayName || profile.username}
                            </Text>
                            <Text style={styles.profileHandle} numberOfLines={1}>
                                @{profile.username}
                            </Text>
                            {memberSince !== '' && (
                                <Text style={[styles.infoLabel, { marginTop: 4 }]}>
                                    {memberSince}
                                </Text>
                            )}
                        </View>
                        <View
                            style={[
                                styles.badgePill,
                                { backgroundColor: badgeBg, borderColor: badgeBorder },
                            ]}
                        >
                            <Text style={[styles.badgePillText, { color: badgeColor }]}>{badgeLabel}</Text>
                        </View>
                    </View>

                    <View style={styles.actionsWrap}>
                        {isSelf && (
                            <SimpleButton
                                title="Gérer mon profil"
                                icon="create-outline"
                                onPress={onGoMyProfile}
                                compact
                            />
                        )}
                        {!isSelf && primaryActions}
                        {!isSelf && (
                            <SimpleButton
                                title="Bloquer"
                                icon="ban-outline"
                                onPress={() => void handleBlock()}
                                disabled={busy}
                                variant="danger"
                                compact
                            />
                        )}
                    </View>
                </View>

                <View style={styles.sectionCard}>
                    <View style={styles.sectionHeaderRow}>
                        <View style={styles.sectionTitleRow}>
                            <Ionicons name="globe-outline" size={18} color={COLORS.accent} />
                            <Text style={styles.sectionTitle}>À propos</Text>
                        </View>
                    </View>
                    {renderValueRow('Bio', profile.bio)}
                </View>

                <View style={styles.sectionCard}>
                    <View style={styles.sectionHeaderRow}>
                        <View style={styles.sectionTitleRow}>
                            <Ionicons name="people-outline" size={18} color={COLORS.accent} />
                            <Text style={styles.sectionTitle}>Infos amis</Text>
                        </View>
                    </View>
                    {!profile.friendsInfo && (
                        <View style={styles.lockBox}>
                            <Ionicons name="lock-closed-outline" size={18} color={COLORS.textMuted} />
                            <Text style={styles.lockText}>
                                Ajoute @{profile.username} en ami pour débloquer sa ville, sa date de naissance, son Instagram et son lieu favori.
                            </Text>
                        </View>
                    )}
                    {profile.friendsInfo && (
                        <View>
                            {renderValueRow('Ville', profile.friendsInfo.city)}
                            {renderValueRow('Date de naissance', profile.friendsInfo.birthDate)}
                            {renderValueRow('Instagram', profile.friendsInfo.instagramHandle)}
                            {renderValueRow('Lieu / club favori', profile.friendsInfo.favoriteVenue)}
                        </View>
                    )}
                </View>

                <View style={styles.sectionCard}>
                    <View style={styles.sectionHeaderRow}>
                        <View style={styles.sectionTitleRow}>
                            <Ionicons name="musical-notes-outline" size={18} color={COLORS.accent} />
                            <Text style={styles.sectionTitle}>Préférences musicales</Text>
                        </View>
                    </View>
                    {renderTagRow('Genres favoris', profile.musicPreferences?.genres)}
                    {renderTagRow('Artistes favoris', profile.musicPreferences?.artists)}
                    {renderTagRow('Ambiances / moods', profile.musicPreferences?.moods)}
                </View>
            </View>
        </ScrollView>
    );
}

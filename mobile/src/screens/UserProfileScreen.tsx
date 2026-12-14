/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   UserProfileScreen.tsx                              :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: adnen <adnen@student.42.fr>                +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/08 05:24:00 by adnen             #+#    #+#             */
/*   Updated: 2026/12/08 05:24:00 by adnen            ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import { useEffect, useRef, useState } from 'react';
import { Text, View } from 'react-native';
import { ApiError, type TokenPair } from '../api/client';
import { confirmAction } from '../api/confirm';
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
import { SimpleButton } from '../components/SimpleButton';
import { UserAvatar } from '../components/UserAvatar';
import { styles } from '../styles/styles';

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

function renderValueRow(label: string, value: string | null | undefined)
{
    let content = <Text style={styles.valueEmpty}>Non renseigné</Text>;
    if (value && value.trim() !== '')
        content = <Text style={styles.valueText}>{value}</Text>;
    return (
        <View style={styles.infoRow}>
            <Text style={styles.label}>{label}</Text>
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
            <Text style={styles.label}>{label}</Text>
            {content}
        </View>
    );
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
    const tokensRef = useRef<TokenPair>(tokens);
    tokensRef.current = tokens;
    const loadSeqRef = useRef(0);
    const mountedRef = useRef(true);

    const [profile, setProfile] = useState<PublicProfile | null>(null);
    const [relation, setRelation] = useState<RelationState>('none');
    const [isSelf, setIsSelf] = useState(false);
    const [incomingRequestId, setIncomingRequestId] = useState<string | null>(null);
    const [loading, setLoading] = useState(true);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');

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

    async function loadAll(showLoader = false): Promise<boolean>
    {
        const seq = loadSeqRef.current + 1;
        loadSeqRef.current = seq;
        if (showLoader)
            setLoading(true);
        try
        {
            const data = await getUserProfile(apiUrl, userId, tokensRef.current, syncTokens);
            if (!mountedRef.current || seq !== loadSeqRef.current)
                return false;

            // Le serveur ne renvoie `email` que lorsque le viewer consulte son propre UUID
            if (typeof data.email === 'string' && data.email.length > 0)
            {
                setProfile(data);
                setIsSelf(true);
                setRelation('none');
                setIncomingRequestId(null);
                return true;
            }

            const overview = await loadFriendsOverview(apiUrl, tokensRef.current, syncTokens);
            if (!mountedRef.current || seq !== loadSeqRef.current)
                return false;

            setIsSelf(false);
            setProfile(data);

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
            if (showLoader && mountedRef.current && seq === loadSeqRef.current)
                setLoading(false);
        }
    }

    useEffect(() =>
    {
        setError('');
        setSuccess('');
        void loadAll(true);
    }, [userId]);

    async function runAction(action: () => Promise<string>, fallback: string): Promise<void>
    {
        if (busy)
            return;
        setBusy(true);
        setError('');
        setSuccess('');
        try
        {
            const msg = await action();
            const refreshed = await loadAll(false);
            if (refreshed && mountedRef.current)
                setSuccess(msg);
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
            if (err instanceof Error)
                setError(err.message);
            else
                setError(fallback);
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
        if (!incomingRequestId)
            return;
        await runAction(async () =>
        {
            await rejectFriendRequest(apiUrl, incomingRequestId, tokensRef.current, syncTokens);
            return 'Demande refusée (cooldown 24 h activé).';
        }, 'Impossible de refuser la demande.');
    }

    async function handleRemove(): Promise<void>
    {
        if (busy)
            return;
        if (relation === 'friend')
        {
            const ok = await confirmAction(
                'Retirer cet ami ?',
                'Tu ne verras plus ses informations réservées aux amis.',
            );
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
        const ok = await confirmAction(
            `Bloquer @${profile.username} ?`,
            'Votre amitié sera supprimée et ce profil ne sera plus visible.',
        );
        if (!ok)
            return;

        setBusy(true);
        setError('');
        try
        {
            await blockUser(apiUrl, userId, tokensRef.current, syncTokens);
            onBack(`@${profile.username} a été bloqué.`);
        }
        catch (err)
        {
            if (err instanceof ApiError && err.status === 401)
            {
                await onSessionExpired();
                return;
            }
            if (err instanceof Error)
                setError(err.message);
            else
                setError('Impossible de bloquer cet utilisateur.');
        }
        finally
        {
            setBusy(false);
        }
    }

    if (loading)
        return <Text style={styles.footerText}>Chargement du profil...</Text>;

    if (!profile)
    {
        return (
            <View style={styles.settingsWrap}>
                <View style={styles.sectionCard}>
                    <AlertBanner kind="error" message={error} onDismiss={() => setError('')} />
                    <View style={styles.profileActionsRow}>
                        <SimpleButton
                            title="Réessayer"
                            onPress={() => void loadAll(true)}
                            compact
                        />
                        <SimpleButton
                            title="← Retour aux amis"
                            onPress={() => onBack()}
                            variant="outline"
                            compact
                        />
                    </View>
                </View>
            </View>
        );
    }

    let badge = (
        <View style={styles.badgeNeutral}>
            <Text style={styles.badgeNeutralText}>Public</Text>
        </View>
    );
    if (isSelf)
    {
        badge = (
            <View style={styles.badgeOk}>
                <Text style={styles.badgeOkText}>Ton profil</Text>
            </View>
        );
    }
    if (!isSelf && relation === 'friend')
    {
        badge = (
            <View style={styles.badgeOk}>
                <Text style={styles.badgeOkText}>Ami</Text>
            </View>
        );
    }
    if (relation === 'incoming')
    {
        badge = (
            <View style={styles.badgeWip}>
                <Text style={styles.badgeWipText}>Demande reçue</Text>
            </View>
        );
    }
    if (relation === 'outgoing')
    {
        badge = (
            <View style={styles.badgeNeutral}>
                <Text style={styles.badgeNeutralText}>En attente</Text>
            </View>
        );
    }

    let primaryActions = (
        <SimpleButton title="Ajouter en ami" onPress={handleAdd} disabled={busy} compact />
    );
    if (relation === 'friend')
    {
        primaryActions = (
            <SimpleButton
                title="Retirer des amis"
                onPress={handleRemove}
                disabled={busy}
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
                onPress={handleRemove}
                disabled={busy}
                variant="outline"
                compact
            />
        );
    }
    if (relation === 'incoming')
    {
        primaryActions = (
            <View style={styles.rowActions}>
                <SimpleButton title="Accepter" onPress={handleAccept} disabled={busy} compact />
                <SimpleButton
                    title="Refuser"
                    onPress={handleReject}
                    disabled={busy}
                    variant="outline"
                    compact
                />
            </View>
        );
    }

    let friendsSection = (
        <View style={styles.lockBox}>
            <Text style={styles.lockText}>
                Réservé aux amis — le serveur n'envoie pas la ville, la date de naissance, l'Instagram ni le lieu favori tant que vous n'êtes pas amis.
            </Text>
        </View>
    );
    if (profile.friendsInfo)
    {
        friendsSection = (
            <View>
                {renderValueRow('Ville', profile.friendsInfo.city)}
                {renderValueRow('Date de naissance', profile.friendsInfo.birthDate)}
                {renderValueRow('Instagram', profile.friendsInfo.instagramHandle)}
                {renderValueRow('Lieu / club favori', profile.friendsInfo.favoriteVenue)}
            </View>
        );
    }

    return (
        <View style={styles.settingsWrap}>
            <View style={styles.backRow}>
                <SimpleButton
                    title="← Retour aux amis"
                    onPress={() => onBack()}
                    variant="outline"
                    compact
                />
            </View>

            <AlertBanner kind="success" message={success} onDismiss={() => setSuccess('')} />
            <AlertBanner kind="error" message={error} onDismiss={() => setError('')} />

            <View style={styles.sectionCard}>
                <View style={styles.profileHeader}>
                    <UserAvatar
                        username={profile.username}
                        displayName={profile.displayName}
                        avatarUrl={profile.avatarUrl}
                    />
                    <View style={styles.profileMeta}>
                        <Text style={styles.profileName}>
                            {profile.displayName || profile.username}
                        </Text>
                        <Text style={styles.profileHandle}>@{profile.username}</Text>
                    </View>
                    {badge}
                </View>
                <View style={styles.profileActionsRow}>
                    {isSelf && (
                        <SimpleButton
                            title="Gérer mon profil →"
                            onPress={onGoMyProfile}
                            compact
                        />
                    )}
                    {!isSelf && primaryActions}
                    {!isSelf && (
                        <SimpleButton
                            title="Bloquer"
                            onPress={handleBlock}
                            disabled={busy}
                            variant="danger"
                            compact
                        />
                    )}
                </View>
            </View>

            <View style={styles.sectionCard}>
                <Text style={styles.sectionTitle}>Profil</Text>
                <Text style={styles.sectionSub}>
                    Visibilité appliquée côté serveur selon votre relation.
                </Text>

                <Text style={styles.groupLabel}>Public</Text>
                {renderValueRow('Bio', profile.bio)}

                <Text style={styles.groupLabel}>Amis uniquement</Text>
                {friendsSection}

                {!isSelf && (
                    <View>
                        <Text style={styles.groupLabel}>Privé</Text>
                        <View style={styles.lockBox}>
                            <Text style={styles.lockText}>
                                Toujours masqué aux autres utilisateurs (email, téléphone et adresse jamais transmis).
                            </Text>
                        </View>
                    </View>
                )}

                <Text style={styles.groupLabel}>Préférences musicales</Text>
                {renderTagRow('Genres favoris', profile.musicPreferences?.genres)}
                {renderTagRow('Artistes favoris', profile.musicPreferences?.artists)}
                {renderTagRow('Ambiances / moods', profile.musicPreferences?.moods)}
            </View>
        </View>
    );
}

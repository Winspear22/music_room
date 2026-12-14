/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   ProfileScreen.tsx                                  :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: adnen <adnen@student.42.fr>                +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/08 03:25:46 by adnen             #+#    #+#             */
/*   Updated: 2026/12/14 05:10:00 by adnen            ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import { Ionicons } from '@expo/vector-icons';
import { useEffect, useRef, useState } from 'react';
import { RefreshControl, ScrollView, Text, View } from 'react-native';
import { ApiError, authRequest, type TokenPair } from '../api/client';
import {
    buildLinkIssueFromError,
    formatProviderLabel,
    formatUnlinkError,
    getLinkedProviders,
    isSessionExpiredError,
    type OAuthLinkIssue,
    type OAuthProvider,
    startOAuthLink,
    unlinkOAuthProvider,
} from '../api/oauth';
import { AlertBanner } from '../components/AlertBanner';
import { ChipInput } from '../components/ChipInput';
import { useConfirm } from '../components/ConfirmModal';
import { Field } from '../components/Field';
import { ProviderLogo } from '../components/OAuthButton';
import { PasswordStrength } from '../components/PasswordStrength';
import { SimpleButton } from '../components/SimpleButton';
import { SkeletonCard } from '../components/Skeleton';
import { useToast } from '../components/ToastProvider';
import { UserAvatar } from '../components/UserAvatar';
import { COLORS, styles } from '../styles/styles';

type SectionKey = 'public' | 'friends' | 'private' | 'music';

interface UserProfile
{
    id: string;
    username: string;
    email?: string;
    isEmailVerified?: boolean;
    hasPassword?: boolean;
    displayName: string | null;
    avatarUrl: string | null;
    bio: string | null;
    createdAt?: string;
    friendsInfo?: {
        city?: string;
        birthDate?: string;
        instagramHandle?: string;
        favoriteVenue?: string;
    };
    privateInfo?: {
        phoneNumber?: string;
        personalAddress?: string;
    };
    musicPreferences?: {
        genres?: string[];
        artists?: string[];
        moods?: string[];
    };
}

interface ProfileScreenProps
{
    apiUrl: string;
    tokens: TokenPair;
    initialNotice: string;
    initialError: string;
    onProfileUpdated: (summary: { username: string; displayName: string | null; avatarUrl: string | null }) => void;
    onTokensRefreshed: (next: TokenPair) => Promise<void>;
    onLogout: () => Promise<void>;
    onLogoutAll: () => Promise<void>;
    onSessionExpired: () => Promise<void>;
    onGoReset: (email: string) => void;
    onLinkIssue: (issue: OAuthLinkIssue) => void;
}

const PROVIDERS: Array<{ id: OAuthProvider; name: string; desc: string }> = [
    { id: 'google', name: 'Google', desc: 'Connexion rapide avec ton compte Google' },
    { id: 'facebook', name: 'Facebook', desc: 'Connexion rapide avec ton compte Facebook' },
    { id: '42', name: 'Intra 42', desc: 'Connexion avec ton login étudiant 42' },
];

const GENRE_SUGGESTIONS = ['Techno', 'Hip-Hop', 'Jazz', 'House', 'Lo-Fi', 'Anime OST', 'City Pop', 'Rock'];
const MOOD_SUGGESTIONS = ['Chill', 'Party', 'Focus', 'Night', 'Energy', 'Workout'];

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

export function ProfileScreen({
    apiUrl,
    tokens,
    initialNotice,
    initialError,
    onProfileUpdated,
    onTokensRefreshed,
    onLogout,
    onLogoutAll,
    onSessionExpired,
    onGoReset,
    onLinkIssue,
}: ProfileScreenProps)
{
    const { showToast } = useToast();
    const { confirm } = useConfirm();
    const tokensRef = useRef<TokenPair>(tokens);
    tokensRef.current = tokens;
    const mountedRef = useRef(true);

    const [profile, setProfile] = useState<UserProfile | null>(null);
    const [linkedProviders, setLinkedProviders] = useState<OAuthProvider[]>([]);
    const [editingSection, setEditingSection] = useState<SectionKey | null>(null);

    // Brouillons par section (édition par bloc au lieu de 12 boutons séparés)
    const [draftDisplayName, setDraftDisplayName] = useState('');
    const [draftAvatarUrl, setDraftAvatarUrl] = useState('');
    const [draftBio, setDraftBio] = useState('');

    const [draftCity, setDraftCity] = useState('');
    const [draftBirthDate, setDraftBirthDate] = useState('');
    const [draftInstagram, setDraftInstagram] = useState('');
    const [draftVenue, setDraftVenue] = useState('');

    const [draftPhone, setDraftPhone] = useState('');
    const [draftAddress, setDraftAddress] = useState('');

    const [draftGenres, setDraftGenres] = useState<string[]>([]);
    const [draftArtists, setDraftArtists] = useState<string[]>([]);
    const [draftMoods, setDraftMoods] = useState<string[]>([]);

    const [showPasswordForm, setShowPasswordForm] = useState(false);
    const [currentPassword, setCurrentPassword] = useState('');
    const [newPassword, setNewPassword] = useState('');

    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [busyKey, setBusyKey] = useState<string | null>(null);
    const [error, setError] = useState(initialError);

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

    useEffect(() =>
    {
        if (initialError)
            setError(initialError);
    }, [initialError]);

    async function syncTokens(next: TokenPair): Promise<void>
    {
        tokensRef.current = next;
        await onTokensRefreshed(next);
    }

    async function loadProfile(isPull = false): Promise<void>
    {
        if (isPull)
            setRefreshing(true);
        else
            setLoading(true);
        try
        {
            const [data, linked] = await Promise.all([
                authRequest<UserProfile>(apiUrl, '/users/me', tokensRef.current, syncTokens),
                getLinkedProviders(apiUrl, tokensRef.current, syncTokens),
            ]);
            if (!mountedRef.current)
                return;
            setProfile(data);
            setLinkedProviders(linked);
            setError('');
            onProfileUpdated({
                username: data.username,
                displayName: data.displayName,
                avatarUrl: data.avatarUrl,
            });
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
                setError('Impossible de charger le profil.');
        }
        finally
        {
            if (mountedRef.current)
            {
                if (isPull)
                    setRefreshing(false);
                else
                    setLoading(false);
            }
        }
    }

    useEffect(() =>
    {
        void loadProfile(false);
    }, [apiUrl]);

    function openSectionEdit(section: SectionKey)
    {
        if (!profile || busyKey !== null)
            return;
        setError('');
        if (section === 'public')
        {
            setDraftDisplayName(profile.displayName ?? '');
            setDraftAvatarUrl(profile.avatarUrl ?? '');
            setDraftBio(profile.bio ?? '');
        }
        if (section === 'friends')
        {
            setDraftCity(profile.friendsInfo?.city ?? '');
            setDraftBirthDate(profile.friendsInfo?.birthDate ?? '');
            setDraftInstagram(profile.friendsInfo?.instagramHandle ?? '');
            setDraftVenue(profile.friendsInfo?.favoriteVenue ?? '');
        }
        if (section === 'private')
        {
            setDraftPhone(profile.privateInfo?.phoneNumber ?? '');
            setDraftAddress(profile.privateInfo?.personalAddress ?? '');
        }
        if (section === 'music')
        {
            setDraftGenres(profile.musicPreferences?.genres ?? []);
            setDraftArtists(profile.musicPreferences?.artists ?? []);
            setDraftMoods(profile.musicPreferences?.moods ?? []);
        }
        setEditingSection(section);
    }

    async function saveSection(section: SectionKey)
    {
        if (busyKey !== null)
            return;
        setBusyKey(`save-${section}`);
        setError('');
        let body: Record<string, unknown> = {};
        let toastLabel = 'Section enregistrée !';

        if (section === 'public')
        {
            body = {
                displayName: draftDisplayName.trim(),
                avatarUrl: draftAvatarUrl.trim(),
                bio: draftBio.trim(),
            };
            toastLabel = 'Informations publiques enregistrées !';
        }
        if (section === 'friends')
        {
            body = {
                friendsInfo: {
                    city: draftCity.trim(),
                    birthDate: draftBirthDate.trim(),
                    instagramHandle: draftInstagram.trim(),
                    favoriteVenue: draftVenue.trim(),
                },
            };
            toastLabel = 'Infos réservées aux amis enregistrées !';
        }
        if (section === 'private')
        {
            body = {
                privateInfo: {
                    phoneNumber: draftPhone.trim(),
                    personalAddress: draftAddress.trim(),
                },
            };
            toastLabel = 'Informations privées enregistrées !';
        }
        if (section === 'music')
        {
            body = {
                musicPreferences: {
                    genres: draftGenres,
                    artists: draftArtists,
                    moods: draftMoods,
                },
            };
            toastLabel = 'Préférences musicales enregistrées !';
        }

        try
        {
            const updated = await authRequest<UserProfile>(
                apiUrl,
                '/users/me',
                tokensRef.current,
                syncTokens,
                { method: 'PATCH', body },
            );
            if (!mountedRef.current)
                return;
            setProfile(updated);
            setEditingSection(null);
            onProfileUpdated({
                username: updated.username,
                displayName: updated.displayName,
                avatarUrl: updated.avatarUrl,
            });
            showToast(toastLabel, 'success');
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
            let msg = 'Erreur lors de la sauvegarde.';
            if (err instanceof Error)
                msg = err.message;
            showToast(msg, 'error');
        }
        finally
        {
            if (mountedRef.current)
                setBusyKey(null);
        }
    }

    async function handleLink(provider: OAuthProvider)
    {
        if (busyKey !== null)
            return;
        setBusyKey(`link-${provider}`);
        setError('');
        try
        {
            const result = await startOAuthLink(apiUrl, provider, tokensRef.current, syncTokens);
            if (!result || result.cancelled || !mountedRef.current)
                return;
            if (result.linked)
            {
                const linkedProvider = result.linked;
                setLinkedProviders((prev) =>
                {
                    if (prev.includes(linkedProvider))
                        return prev;
                    return [...prev, linkedProvider];
                });
                showToast(`Compte ${formatProviderLabel(linkedProvider)} lié avec succès !`, 'success');
                return;
            }
            if (result.issue)
                onLinkIssue(result.issue);
        }
        catch (err)
        {
            if (!mountedRef.current)
                return;
            if (isSessionExpiredError(err))
            {
                await onSessionExpired();
                return;
            }
            if (!(err instanceof ApiError) || err.status === 429)
            {
                let msg = `Impossible de lier ${formatProviderLabel(provider)}.`;
                if (err instanceof Error)
                    msg = err.message;
                showToast(msg, 'error');
                return;
            }
            onLinkIssue(buildLinkIssueFromError(err, provider));
        }
        finally
        {
            if (mountedRef.current)
                setBusyKey(null);
        }
    }

    async function handleUnlink(provider: OAuthProvider, label: string)
    {
        if (busyKey !== null)
            return;
        const confirmed = await confirm({
            title: `Délier ${label} ?`,
            message: 'Tu ne pourras plus te connecter avec ce compte tant que tu ne le lies pas à nouveau.',
            confirmLabel: `Délier ${label}`,
            destructive: true,
        });
        if (!confirmed)
            return;

        setBusyKey(`unlink-${provider}`);
        try
        {
            await unlinkOAuthProvider(apiUrl, provider, tokensRef.current, syncTokens);
            if (!mountedRef.current)
                return;
            setLinkedProviders((prev) => prev.filter((item) => item !== provider));
            showToast(`Compte ${label} délié.`, 'info');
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
            let msg = `Impossible de délier ${label}.`;
            if (err instanceof Error)
                msg = formatUnlinkError(err.message, label);
            showToast(msg, 'error');
        }
        finally
        {
            if (mountedRef.current)
                setBusyKey(null);
        }
    }

    async function handleSetPassword()
    {
        if (busyKey !== null || !profile)
            return;
        if (profile.hasPassword && !currentPassword)
        {
            showToast('Entre ton mot de passe actuel.', 'error');
            return;
        }
        if (!newPassword)
        {
            showToast('Entre un nouveau mot de passe.', 'error');
            return;
        }
        if (profile.hasPassword)
        {
            const confirmed = await confirm({
                title: 'Changer ton mot de passe ?',
                message: 'Toutes tes sessions actives (téléphones et navigateurs) seront déconnectées par sécurité.',
                confirmLabel: 'Changer & déconnecter',
                destructive: true,
            });
            if (!confirmed)
                return;
        }

        setBusyKey('password');
        try
        {
            const body: Record<string, string> = { newPassword };
            if (profile.hasPassword)
                body.currentPassword = currentPassword;
            const res = await authRequest<{ message: string; sessionsRevoked: boolean }>(
                apiUrl,
                '/auth/set-password',
                tokensRef.current,
                syncTokens,
                { method: 'POST', body },
            );
            if (!mountedRef.current)
                return;
            setCurrentPassword('');
            setNewPassword('');
            setShowPasswordForm(false);
            if (res.sessionsRevoked)
            {
                await onLogoutAll();
                return;
            }
            setProfile((prev) =>
            {
                if (!prev)
                    return prev;
                return { ...prev, hasPassword: true };
            });
            showToast('Mot de passe défini ! Tu peux maintenant délier tes comptes OAuth si besoin.', 'success');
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
            let msg = 'Impossible de mettre à jour le mot de passe.';
            if (err instanceof Error)
                msg = err.message;
            showToast(msg, 'error');
        }
        finally
        {
            if (mountedRef.current)
                setBusyKey(null);
        }
    }

    async function handleConfirmLogoutAll()
    {
        if (busyKey !== null)
            return;
        const confirmed = await confirm({
            title: 'Déconnecter tous les appareils ?',
            message: 'Tous tes téléphones et navigateurs seront déconnectés immédiatement.',
            confirmLabel: 'Tout déconnecter',
            destructive: true,
        });
        if (!confirmed)
            return;
        setBusyKey('logout-all');
        try
        {
            await onLogoutAll();
        }
        finally
        {
            if (mountedRef.current)
                setBusyKey(null);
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

    function renderTagRow(label: string, list: string[])
    {
        let content = <Text style={styles.valueEmpty}>Aucun tag</Text>;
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
                        <AlertBanner
                            kind="error"
                            message={error || 'Impossible de charger ton profil.'}
                            onDismiss={() => setError('')}
                        />
                        <View style={styles.actionsWrap}>
                            <SimpleButton
                                title="Réessayer"
                                icon="refresh"
                                onPress={() => void loadProfile(false)}
                                compact
                            />
                        </View>
                    </View>
                </View>
            </ScrollView>
        );
    }

    let handleMeta = `@${profile.username}`;
    if (profile.email)
        handleMeta = `${handleMeta} · ${profile.email}`;
    const memberSince = formatMemberSince(profile.createdAt);
    const genres = profile.musicPreferences?.genres ?? [];
    const artists = profile.musicPreferences?.artists ?? [];
    const moods = profile.musicPreferences?.moods ?? [];

    const isSoleOAuth = !profile.hasPassword && linkedProviders.length === 1;

    let passwordActionLabel = 'Définir';
    let passwordSubtitle = 'Aucun mot de passe défini (compte 100 % OAuth) — définis-en un pour pouvoir délier tes comptes.';
    if (profile.hasPassword)
    {
        passwordActionLabel = 'Changer';
        passwordSubtitle = 'Modifie ton mot de passe actuel ou demande un lien par email.';
    }
    if (showPasswordForm)
        passwordActionLabel = 'Fermer';

    return (
        <ScrollView
            key="profile"
            style={styles.pageScroll}
            contentContainerStyle={styles.pageScrollContent}
            keyboardShouldPersistTaps="handled"
            refreshControl={(
                <RefreshControl
                    refreshing={refreshing}
                    onRefresh={() => void loadProfile(true)}
                    tintColor={COLORS.accent}
                />
            )}
        >
            <View style={styles.settingsWrap}>
                <AlertBanner kind="error" message={error} onDismiss={() => setError('')} />

                {/* Hero identité */}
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
                                {handleMeta}
                            </Text>
                            {memberSince !== '' && (
                                <Text style={[styles.infoLabel, { marginTop: 4 }]}>
                                    {memberSince}
                                </Text>
                            )}
                        </View>
                    </View>

                    <View style={[styles.chipList, { marginTop: 14 }]}>
                        {profile.isEmailVerified && (
                            <View
                                style={[
                                    styles.badgePill,
                                    { backgroundColor: COLORS.successBg, borderColor: COLORS.successBorder },
                                ]}
                            >
                                <Ionicons name="checkmark-circle" size={14} color={COLORS.successText} />
                                <Text style={[styles.badgePillText, { color: COLORS.successText }]}>
                                    Vérifié
                                </Text>
                            </View>
                        )}
                        {linkedProviders.map((provider) => (
                            <View key={provider} style={styles.badgePill}>
                                <ProviderLogo provider={provider} size={13} />
                                <Text style={styles.badgePillText}>
                                    {formatProviderLabel(provider)}
                                </Text>
                            </View>
                        ))}
                    </View>
                </View>

                {/* Bloc 1 : Public */}
                <View style={styles.sectionCard}>
                    <View style={styles.sectionHeaderRow}>
                        <View style={styles.sectionTitleRow}>
                            <Ionicons name="globe-outline" size={18} color={COLORS.accent} />
                            <Text style={styles.sectionTitle}>Public</Text>
                        </View>
                        {editingSection !== 'public' && (
                            <SimpleButton
                                title="Modifier"
                                icon="create-outline"
                                onPress={() => openSectionEdit('public')}
                                disabled={busyKey !== null}
                                variant="outline"
                                compact
                            />
                        )}
                    </View>
                    <Text style={styles.sectionSub}>
                        Visible par tous les membres de Music Room.
                    </Text>

                    {editingSection !== 'public' && (
                        <View>
                            {renderValueRow('Nom affiché', profile.displayName)}
                            {renderValueRow('Bio', profile.bio)}
                            {renderValueRow('Photo de profil (URL)', profile.avatarUrl)}
                        </View>
                    )}

                    {editingSection === 'public' && (
                        <View>
                            <View style={styles.avatarPreviewRow}>
                                <UserAvatar
                                    username={profile.username}
                                    displayName={draftDisplayName || profile.username}
                                    avatarUrl={draftAvatarUrl || null}
                                    size="md"
                                />
                                <View style={styles.listRowText}>
                                    <Text style={styles.infoLabel}>Aperçu en direct</Text>
                                    {draftAvatarUrl.trim() !== '' && (
                                        <SimpleButton
                                            title="Retirer la photo"
                                            icon="trash-outline"
                                            onPress={() => setDraftAvatarUrl('')}
                                            variant="ghost"
                                            compact
                                        />
                                    )}
                                </View>
                            </View>
                            <Field
                                label="Nom affiché"
                                value={draftDisplayName}
                                onChangeText={setDraftDisplayName}
                                placeholder="Adnen"
                                maxLength={120}
                            />
                            <Field
                                label="Photo de profil (URL http/https)"
                                value={draftAvatarUrl}
                                onChangeText={setDraftAvatarUrl}
                                placeholder="https://example.com/avatar.png"
                                keyboardType="url"
                                autoCapitalize="none"
                                helperText="Laisse vide pour utiliser les initiales colorées."
                            />
                            <Field
                                label="Bio"
                                value={draftBio}
                                onChangeText={setDraftBio}
                                placeholder="Parle de tes goûts musicaux, soirées, instruments..."
                                multiline
                                maxLength={500}
                            />
                            <View style={styles.actionsWrap}>
                                <SimpleButton
                                    title="Enregistrer"
                                    icon="checkmark"
                                    onPress={() => void saveSection('public')}
                                    loading={busyKey === 'save-public'}
                                    disabled={busyKey !== null}
                                    compact
                                />
                                <SimpleButton
                                    title="Annuler"
                                    onPress={() => setEditingSection(null)}
                                    disabled={busyKey !== null}
                                    variant="outline"
                                    compact
                                />
                            </View>
                        </View>
                    )}
                </View>

                {/* Bloc 2 : Amis uniquement */}
                <View style={styles.sectionCard}>
                    <View style={styles.sectionHeaderRow}>
                        <View style={styles.sectionTitleRow}>
                            <Ionicons name="people-outline" size={18} color={COLORS.accent} />
                            <Text style={styles.sectionTitle}>Amis uniquement</Text>
                        </View>
                        {editingSection !== 'friends' && (
                            <SimpleButton
                                title="Modifier"
                                icon="create-outline"
                                onPress={() => openSectionEdit('friends')}
                                disabled={busyKey !== null}
                                variant="outline"
                                compact
                            />
                        )}
                    </View>
                    <Text style={styles.sectionSub}>
                        Partagé uniquement avec tes amis acceptés.
                    </Text>

                    {editingSection !== 'friends' && (
                        <View>
                            {renderValueRow('Ville', profile.friendsInfo?.city)}
                            {renderValueRow('Date de naissance', profile.friendsInfo?.birthDate)}
                            {renderValueRow('Instagram', profile.friendsInfo?.instagramHandle)}
                            {renderValueRow('Lieu / club favori', profile.friendsInfo?.favoriteVenue)}
                        </View>
                    )}

                    {editingSection === 'friends' && (
                        <View>
                            <Field
                                label="Ville"
                                value={draftCity}
                                onChangeText={setDraftCity}
                                placeholder="Paris"
                                maxLength={100}
                            />
                            <Field
                                label="Date de naissance"
                                value={draftBirthDate}
                                onChangeText={setDraftBirthDate}
                                placeholder="1999-05-14"
                                helperText="Format recommandé : AAAA-MM-JJ"
                                maxLength={20}
                            />
                            <Field
                                label="Instagram"
                                value={draftInstagram}
                                onChangeText={setDraftInstagram}
                                placeholder="@adnen_music"
                                autoCapitalize="none"
                                maxLength={60}
                            />
                            <Field
                                label="Lieu / club favori"
                                value={draftVenue}
                                onChangeText={setDraftVenue}
                                placeholder="Rex Club"
                                maxLength={120}
                            />
                            <View style={styles.actionsWrap}>
                                <SimpleButton
                                    title="Enregistrer"
                                    icon="checkmark"
                                    onPress={() => void saveSection('friends')}
                                    loading={busyKey === 'save-friends'}
                                    disabled={busyKey !== null}
                                    compact
                                />
                                <SimpleButton
                                    title="Annuler"
                                    onPress={() => setEditingSection(null)}
                                    disabled={busyKey !== null}
                                    variant="outline"
                                    compact
                                />
                            </View>
                        </View>
                    )}
                </View>

                {/* Bloc 3 : Privé */}
                <View style={styles.sectionCard}>
                    <View style={styles.sectionHeaderRow}>
                        <View style={styles.sectionTitleRow}>
                            <Ionicons name="lock-closed-outline" size={18} color={COLORS.accent} />
                            <Text style={styles.sectionTitle}>Privé</Text>
                        </View>
                        {editingSection !== 'private' && (
                            <SimpleButton
                                title="Modifier"
                                icon="create-outline"
                                onPress={() => openSectionEdit('private')}
                                disabled={busyKey !== null}
                                variant="outline"
                                compact
                            />
                        )}
                    </View>
                    <Text style={styles.sectionSub}>
                        Visible uniquement par toi (jamais transmis aux autres utilisateurs).
                    </Text>

                    {editingSection !== 'private' && (
                        <View>
                            {renderValueRow('Téléphone', profile.privateInfo?.phoneNumber)}
                            {renderValueRow('Adresse postale', profile.privateInfo?.personalAddress)}
                        </View>
                    )}

                    {editingSection === 'private' && (
                        <View>
                            <Field
                                label="Téléphone"
                                value={draftPhone}
                                onChangeText={setDraftPhone}
                                placeholder="+33600000000"
                                keyboardType="phone-pad"
                                maxLength={30}
                            />
                            <Field
                                label="Adresse postale"
                                value={draftAddress}
                                onChangeText={setDraftAddress}
                                placeholder="96 Bd Bessières, Paris"
                                maxLength={200}
                            />
                            <View style={styles.actionsWrap}>
                                <SimpleButton
                                    title="Enregistrer"
                                    icon="checkmark"
                                    onPress={() => void saveSection('private')}
                                    loading={busyKey === 'save-private'}
                                    disabled={busyKey !== null}
                                    compact
                                />
                                <SimpleButton
                                    title="Annuler"
                                    onPress={() => setEditingSection(null)}
                                    disabled={busyKey !== null}
                                    variant="outline"
                                    compact
                                />
                            </View>
                        </View>
                    )}
                </View>

                {/* Bloc 4 : Préférences musicales (Chips interactifs) */}
                <View style={styles.sectionCard}>
                    <View style={styles.sectionHeaderRow}>
                        <View style={styles.sectionTitleRow}>
                            <Ionicons name="musical-notes-outline" size={18} color={COLORS.accent} />
                            <Text style={styles.sectionTitle}>Préférences musicales</Text>
                        </View>
                        {editingSection !== 'music' && (
                            <SimpleButton
                                title="Modifier"
                                icon="create-outline"
                                onPress={() => openSectionEdit('music')}
                                disabled={busyKey !== null}
                                variant="outline"
                                compact
                            />
                        )}
                    </View>
                    <Text style={styles.sectionSub}>
                        Aide tes amis et les futures salles à cerner tes goûts.
                    </Text>

                    {editingSection !== 'music' && (
                        <View>
                            {renderTagRow('Genres favoris', genres)}
                            {renderTagRow('Artistes favoris', artists)}
                            {renderTagRow('Ambiances / moods', moods)}
                        </View>
                    )}

                    {editingSection === 'music' && (
                        <View>
                            <ChipInput
                                label="Genres favoris"
                                items={draftGenres}
                                maxItems={20}
                                placeholder="Ex: Techno, Jazz, Anime OST..."
                                suggestions={GENRE_SUGGESTIONS}
                                onChange={setDraftGenres}
                            />
                            <ChipInput
                                label="Artistes favoris"
                                items={draftArtists}
                                maxItems={30}
                                placeholder="Ex: Daft Punk, Nujabes, Miles Davis..."
                                onChange={setDraftArtists}
                            />
                            <ChipInput
                                label="Ambiances / moods"
                                items={draftMoods}
                                maxItems={15}
                                placeholder="Ex: Chill, Party, Focus..."
                                suggestions={MOOD_SUGGESTIONS}
                                onChange={setDraftMoods}
                            />
                            <View style={styles.actionsWrap}>
                                <SimpleButton
                                    title="Enregistrer"
                                    icon="checkmark"
                                    onPress={() => void saveSection('music')}
                                    loading={busyKey === 'save-music'}
                                    disabled={busyKey !== null}
                                    compact
                                />
                                <SimpleButton
                                    title="Annuler"
                                    onPress={() => setEditingSection(null)}
                                    disabled={busyKey !== null}
                                    variant="outline"
                                    compact
                                />
                            </View>
                        </View>
                    )}
                </View>

                {/* Comptes connectés OAuth 2.0 */}
                <View style={styles.sectionCard}>
                    <View style={styles.sectionHeaderRow}>
                        <View style={styles.sectionTitleRow}>
                            <Ionicons name="link-outline" size={18} color={COLORS.accent} />
                            <Text style={styles.sectionTitle}>Comptes connectés</Text>
                        </View>
                    </View>
                    <Text style={styles.sectionSub}>
                        Associe Google, Facebook ou Intra 42 pour te connecter en un clic.
                    </Text>

                    {PROVIDERS.map((item) =>
                    {
                        const isLinked = linkedProviders.includes(item.id);
                        const cannotUnlinkLast = isLinked && isSoleOAuth;
                        let statusText = item.desc;
                        if (isLinked)
                            statusText = 'Compte lié à ton profil';
                        if (cannotUnlinkLast)
                            statusText = 'Seul moyen de connexion — définis un mot de passe ci-dessous pour pouvoir délier';

                        return (
                            <View key={item.id} style={styles.listRow}>
                                <View style={styles.userRowLeft}>
                                    <View style={styles.iconBtn}>
                                        <ProviderLogo provider={item.id} size={18} />
                                    </View>
                                    <View style={styles.listRowText}>
                                        <Text style={styles.listRowTitle} numberOfLines={1}>
                                            {item.name}
                                        </Text>
                                        <Text style={styles.listRowSub} numberOfLines={2}>
                                            {statusText}
                                        </Text>
                                    </View>
                                </View>
                                {!isLinked && (
                                    <SimpleButton
                                        title="Lier"
                                        onPress={() => void handleLink(item.id)}
                                        loading={busyKey === `link-${item.id}`}
                                        disabled={busyKey !== null}
                                        variant="outline"
                                        compact
                                    />
                                )}
                                {isLinked && (
                                    <SimpleButton
                                        title="Délier"
                                        onPress={() => void handleUnlink(item.id, item.name)}
                                        loading={busyKey === `unlink-${item.id}`}
                                        disabled={busyKey !== null || cannotUnlinkLast}
                                        variant="danger"
                                        compact
                                    />
                                )}
                            </View>
                        );
                    })}
                </View>

                {/* Sécurité & sessions */}
                <View style={styles.sectionCard}>
                    <View style={styles.sectionHeaderRow}>
                        <View style={styles.sectionTitleRow}>
                            <Ionicons name="shield-checkmark-outline" size={18} color={COLORS.accent} />
                            <Text style={styles.sectionTitle}>Sécurité & sessions</Text>
                        </View>
                    </View>
                    <Text style={styles.sectionSub}>
                        Gère ton mot de passe et tes appareils connectés.
                    </Text>

                    <View style={styles.listRow}>
                        <View style={styles.listRowText}>
                            <Text style={styles.listRowTitle}>Mot de passe</Text>
                            <Text style={styles.listRowSub}>{passwordSubtitle}</Text>
                        </View>
                        <SimpleButton
                            title={passwordActionLabel}
                            onPress={() => setShowPasswordForm(!showPasswordForm)}
                            disabled={busyKey !== null}
                            variant="outline"
                            compact
                        />
                    </View>

                    {showPasswordForm && (
                        <View style={styles.resendWrap}>
                            {profile.hasPassword && (
                                <Field
                                    label="Mot de passe actuel"
                                    value={currentPassword}
                                    onChangeText={setCurrentPassword}
                                    placeholder="••••••••••"
                                    autoCapitalize="none"
                                    autoComplete="current-password"
                                    textContentType="password"
                                    secureTextEntry
                                    returnKeyType="next"
                                />
                            )}
                            <Field
                                label="Nouveau mot de passe"
                                value={newPassword}
                                onChangeText={setNewPassword}
                                placeholder="Choisis un mot de passe solide"
                                autoCapitalize="none"
                                autoComplete="new-password"
                                textContentType="newPassword"
                                secureTextEntry
                                returnKeyType="done"
                                onSubmitEditing={() => void handleSetPassword()}
                            />
                            <PasswordStrength password={newPassword} />
                            <View style={styles.actionsWrap}>
                                <SimpleButton
                                    title="Enregistrer le mot de passe"
                                    icon="key-outline"
                                    onPress={() => void handleSetPassword()}
                                    loading={busyKey === 'password'}
                                    disabled={busyKey !== null}
                                    compact
                                />
                                {profile.hasPassword && (
                                    <SimpleButton
                                        title="Mot de passe oublié ?"
                                        onPress={() => onGoReset(profile.email ?? '')}
                                        disabled={busyKey !== null}
                                        variant="outline"
                                        compact
                                    />
                                )}
                            </View>
                        </View>
                    )}

                    <View style={styles.listRow}>
                        <View style={styles.listRowText}>
                            <Text style={styles.listRowTitle}>Session actuelle</Text>
                            <Text style={styles.listRowSub}>
                                Ferme ta session sur cet appareil
                            </Text>
                        </View>
                        <SimpleButton
                            title="Déconnexion"
                            icon="log-out-outline"
                            onPress={() => void onLogout()}
                            disabled={busyKey !== null}
                            variant="outline"
                            compact
                        />
                    </View>

                    <View style={styles.listRow}>
                        <View style={styles.listRowText}>
                            <Text style={styles.listRowTitle}>Tous les appareils</Text>
                            <Text style={styles.listRowSub}>
                                Déconnecte tous les téléphones et navigateurs
                            </Text>
                        </View>
                        <SimpleButton
                            title="Tout déconnecter"
                            icon="power-outline"
                            onPress={() => void handleConfirmLogoutAll()}
                            loading={busyKey === 'logout-all'}
                            disabled={busyKey !== null}
                            variant="danger"
                            compact
                        />
                    </View>
                </View>
            </View>
        </ScrollView>
    );
}

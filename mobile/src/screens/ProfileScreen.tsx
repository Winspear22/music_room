/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   ProfileScreen.tsx                                  :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: adnen <adnen@student.42.fr>                +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/08 03:25:46 by adnen             #+#    #+#             */
/*   Updated: 2026/12/08 04:12:00 by adnen            ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import { useEffect, useRef, useState } from 'react';
import { Text, View } from 'react-native';
import { ApiError, authRequest, type TokenPair } from '../api/client';
import { confirmAction } from '../api/confirm';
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
import { EditableRow } from '../components/EditableRow';
import { Field } from '../components/Field';
import { SimpleButton } from '../components/SimpleButton';
import { UserAvatar } from '../components/UserAvatar';
import { styles } from '../styles/styles';

type ProfileFieldKey =
    | 'displayName'
    | 'avatarUrl'
    | 'bio'
    | 'city'
    | 'birthDate'
    | 'instagramHandle'
    | 'favoriteVenue'
    | 'phoneNumber'
    | 'personalAddress'
    | 'genres'
    | 'artists'
    | 'moods';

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
    onTokensRefreshed: (next: TokenPair) => Promise<void>;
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

function parseList(raw: string): string[]
{
    return raw
        .split(',')
        .map((item) => item.trim())
        .filter((item) => item.length > 0);
}

function buildPatchBody(field: ProfileFieldKey, raw: string): Record<string, unknown>
{
    const trimmed = raw.trim();
    if (field === 'displayName')
        return { displayName: trimmed };
    if (field === 'avatarUrl')
        return { avatarUrl: trimmed };
    if (field === 'bio')
        return { bio: trimmed };
    if (field === 'city')
        return { friendsInfo: { city: trimmed } };
    if (field === 'birthDate')
        return { friendsInfo: { birthDate: trimmed } };
    if (field === 'instagramHandle')
        return { friendsInfo: { instagramHandle: trimmed } };
    if (field === 'favoriteVenue')
        return { friendsInfo: { favoriteVenue: trimmed } };
    if (field === 'phoneNumber')
        return { privateInfo: { phoneNumber: trimmed } };
    if (field === 'personalAddress')
        return { privateInfo: { personalAddress: trimmed } };
    if (field === 'genres')
        return { musicPreferences: { genres: parseList(raw) } };
    if (field === 'artists')
        return { musicPreferences: { artists: parseList(raw) } };
    return { musicPreferences: { moods: parseList(raw) } };
}

export function ProfileScreen({
    apiUrl,
    tokens,
    initialNotice,
    initialError,
    onTokensRefreshed,
    onLogoutAll,
    onSessionExpired,
    onGoReset,
    onLinkIssue,
}: ProfileScreenProps)
{
    const tokensRef = useRef<TokenPair>(tokens);
    tokensRef.current = tokens;
    const mountedRef = useRef(true);

    const [profile, setProfile] = useState<UserProfile | null>(null);
    const [linkedProviders, setLinkedProviders] = useState<OAuthProvider[]>([]);
    const [editingField, setEditingField] = useState<ProfileFieldKey | null>(null);
    const [showPasswordForm, setShowPasswordForm] = useState(false);
    const [currentPassword, setCurrentPassword] = useState('');
    const [newPassword, setNewPassword] = useState('');
    const [loading, setLoading] = useState(true);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState(initialError);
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

    async function loadProfile(): Promise<void>
    {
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
                setLoading(false);
        }
    }

    useEffect(() =>
    {
        void loadProfile();
    }, [apiUrl]);

    async function handleSaveField(field: ProfileFieldKey, nextValue: string)
    {
        if (busy)
            return;
        setBusy(true);
        setError('');
        setSuccess('');
        try
        {
            const updated = await authRequest<UserProfile>(
                apiUrl,
                '/users/me',
                tokensRef.current,
                syncTokens,
                {
                    method: 'PATCH',
                    body: buildPatchBody(field, nextValue),
                },
            );
            if (!mountedRef.current)
                return;
            setProfile(updated);
            setEditingField(null);
            setSuccess('Modification enregistrée !');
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
                setError('Erreur lors de la sauvegarde.');
        }
        finally
        {
            if (mountedRef.current)
                setBusy(false);
        }
    }

    async function handleLink(provider: OAuthProvider)
    {
        if (busy)
            return;
        setBusy(true);
        setError('');
        setSuccess('');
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
                setSuccess(`Compte ${formatProviderLabel(linkedProvider)} lié avec succès !`);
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
                if (err instanceof Error)
                    setError(err.message);
                else
                    setError(`Impossible de lier ${formatProviderLabel(provider)}.`);
                return;
            }
            onLinkIssue(buildLinkIssueFromError(err, provider));
        }
        finally
        {
            if (mountedRef.current)
                setBusy(false);
        }
    }

    async function handleUnlink(provider: OAuthProvider, label: string)
    {
        if (busy)
            return;
        const confirmed = await confirmAction(
            `Délier ${label} ?`,
            'Tu ne pourras plus te connecter avec ce compte tant que tu ne le lies pas à nouveau.',
        );
        if (!confirmed)
            return;

        setBusy(true);
        setError('');
        setSuccess('');
        try
        {
            await unlinkOAuthProvider(apiUrl, provider, tokensRef.current, syncTokens);
            if (!mountedRef.current)
                return;
            setLinkedProviders((prev) => prev.filter((item) => item !== provider));
            setSuccess(`Compte ${label} délié.`);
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
                setError(formatUnlinkError(err.message, label));
            else
                setError(`Impossible de délier ${label}.`);
        }
        finally
        {
            if (mountedRef.current)
                setBusy(false);
        }
    }

    async function handleSetPassword()
    {
        if (busy || !profile)
            return;
        if (profile.hasPassword && !currentPassword)
        {
            setError('Entre ton mot de passe actuel.');
            return;
        }
        if (!newPassword)
        {
            setError('Entre un nouveau mot de passe.');
            return;
        }
        if (profile.hasPassword)
        {
            const confirmed = await confirmAction(
                'Changer ton mot de passe ?',
                'Toutes tes sessions actives (téléphones et navigateurs) seront déconnectées par sécurité.',
            );
            if (!confirmed)
                return;
        }

        setBusy(true);
        setError('');
        setSuccess('');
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
            setSuccess('Mot de passe défini ! Tu peux maintenant te connecter avec email + mot de passe ou délier tes comptes OAuth.');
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
                setError('Impossible de mettre à jour le mot de passe.');
        }
        finally
        {
            if (mountedRef.current)
                setBusy(false);
        }
    }

    async function handleConfirmLogoutAll()
    {
        if (busy)
            return;
        const confirmed = await confirmAction(
            'Déconnecter tous les appareils ?',
            'Toutes tes sessions actives (téléphones et navigateurs) seront immédiatement fermées.',
        );
        if (!confirmed)
            return;
        setBusy(true);
        try
        {
            await onLogoutAll();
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
                    <AlertBanner
                        kind="error"
                        message={error || 'Impossible de charger ton profil.'}
                        onDismiss={() => setError('')}
                    />
                    <View style={styles.profileActionsRow}>
                        <SimpleButton title="Réessayer" onPress={() => void loadProfile()} compact />
                    </View>
                </View>
            </View>
        );
    }

    let verifiedBadge = null;
    if (profile.isEmailVerified)
    {
        verifiedBadge = (
            <View style={styles.badgeOk}>
                <Text style={styles.badgeOkText}>Vérifié</Text>
            </View>
        );
    }

    let handleMeta = `@${profile.username}`;
    if (profile.email)
        handleMeta = `${handleMeta} · ${profile.email}`;

    const headerCard = (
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
                    <Text style={styles.profileHandle}>{handleMeta}</Text>
                </View>
                {verifiedBadge}
            </View>
        </View>
    );

    const genres = profile.musicPreferences?.genres ?? [];
    const artists = profile.musicPreferences?.artists ?? [];
    const moods = profile.musicPreferences?.moods ?? [];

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
        <View style={styles.settingsWrap}>
            {headerCard}
            <AlertBanner kind="success" message={success} onDismiss={() => setSuccess('')} />
            <AlertBanner kind="error" message={error} onDismiss={() => setError('')} />

            <View style={styles.sectionCard}>
                <Text style={styles.sectionTitle}>Informations du profil</Text>
                <Text style={styles.sectionSub}>
                    Clique sur Modifier pour éditer un champ selon son niveau de visibilité.
                </Text>

                <Text style={styles.groupLabel}>Public</Text>
                <EditableRow
                    label="Nom affiché"
                    value={profile?.displayName ?? ''}
                    placeholder="Adnen"
                    isEditing={editingField === 'displayName'}
                    disabled={busy}
                    onStartEdit={() => setEditingField('displayName')}
                    onCancel={() => setEditingField(null)}
                    onSave={(val) => handleSaveField('displayName', val)}
                />
                <EditableRow
                    label="Photo de profil (URL http/https)"
                    value={profile?.avatarUrl ?? ''}
                    placeholder="https://example.com/avatar.png"
                    keyboardType="url"
                    autoCapitalize="none"
                    isEditing={editingField === 'avatarUrl'}
                    disabled={busy}
                    onStartEdit={() => setEditingField('avatarUrl')}
                    onCancel={() => setEditingField(null)}
                    onSave={(val) => handleSaveField('avatarUrl', val)}
                />
                <EditableRow
                    label="Bio"
                    value={profile?.bio ?? ''}
                    placeholder="Fan de techno et jazz"
                    isEditing={editingField === 'bio'}
                    disabled={busy}
                    onStartEdit={() => setEditingField('bio')}
                    onCancel={() => setEditingField(null)}
                    onSave={(val) => handleSaveField('bio', val)}
                />

                <Text style={styles.groupLabel}>Amis uniquement</Text>
                <EditableRow
                    label="Ville"
                    value={profile?.friendsInfo?.city ?? ''}
                    placeholder="Paris"
                    isEditing={editingField === 'city'}
                    disabled={busy}
                    onStartEdit={() => setEditingField('city')}
                    onCancel={() => setEditingField(null)}
                    onSave={(val) => handleSaveField('city', val)}
                />
                <EditableRow
                    label="Date de naissance"
                    value={profile?.friendsInfo?.birthDate ?? ''}
                    placeholder="1999-05-14"
                    autoCapitalize="none"
                    isEditing={editingField === 'birthDate'}
                    disabled={busy}
                    onStartEdit={() => setEditingField('birthDate')}
                    onCancel={() => setEditingField(null)}
                    onSave={(val) => handleSaveField('birthDate', val)}
                />
                <EditableRow
                    label="Instagram"
                    value={profile?.friendsInfo?.instagramHandle ?? ''}
                    placeholder="@adnen_music"
                    autoCapitalize="none"
                    isEditing={editingField === 'instagramHandle'}
                    disabled={busy}
                    onStartEdit={() => setEditingField('instagramHandle')}
                    onCancel={() => setEditingField(null)}
                    onSave={(val) => handleSaveField('instagramHandle', val)}
                />
                <EditableRow
                    label="Lieu / club favori"
                    value={profile?.friendsInfo?.favoriteVenue ?? ''}
                    placeholder="Rex Club"
                    isEditing={editingField === 'favoriteVenue'}
                    disabled={busy}
                    onStartEdit={() => setEditingField('favoriteVenue')}
                    onCancel={() => setEditingField(null)}
                    onSave={(val) => handleSaveField('favoriteVenue', val)}
                />

                <Text style={styles.groupLabel}>Privé (toi uniquement)</Text>
                <EditableRow
                    label="Téléphone"
                    value={profile?.privateInfo?.phoneNumber ?? ''}
                    placeholder="+33600000000"
                    autoCapitalize="none"
                    isEditing={editingField === 'phoneNumber'}
                    disabled={busy}
                    onStartEdit={() => setEditingField('phoneNumber')}
                    onCancel={() => setEditingField(null)}
                    onSave={(val) => handleSaveField('phoneNumber', val)}
                />
                <EditableRow
                    label="Adresse postale"
                    value={profile?.privateInfo?.personalAddress ?? ''}
                    placeholder="96 Bd Bessières, Paris"
                    isEditing={editingField === 'personalAddress'}
                    disabled={busy}
                    onStartEdit={() => setEditingField('personalAddress')}
                    onCancel={() => setEditingField(null)}
                    onSave={(val) => handleSaveField('personalAddress', val)}
                />

                <Text style={styles.groupLabel}>Préférences musicales</Text>
                <EditableRow
                    label="Genres favoris (séparés par des virgules)"
                    value={genres.join(', ')}
                    tags={genres}
                    placeholder="Techno, Jazz, Hip-Hop"
                    isEditing={editingField === 'genres'}
                    disabled={busy}
                    onStartEdit={() => setEditingField('genres')}
                    onCancel={() => setEditingField(null)}
                    onSave={(val) => handleSaveField('genres', val)}
                />
                <EditableRow
                    label="Artistes favoris (séparés par des virgules)"
                    value={artists.join(', ')}
                    tags={artists}
                    placeholder="Daft Punk, Miles Davis"
                    isEditing={editingField === 'artists'}
                    disabled={busy}
                    onStartEdit={() => setEditingField('artists')}
                    onCancel={() => setEditingField(null)}
                    onSave={(val) => handleSaveField('artists', val)}
                />
                <EditableRow
                    label="Ambiances / moods (séparés par des virgules)"
                    value={moods.join(', ')}
                    tags={moods}
                    placeholder="Chill, Party, Focus"
                    isEditing={editingField === 'moods'}
                    disabled={busy}
                    onStartEdit={() => setEditingField('moods')}
                    onCancel={() => setEditingField(null)}
                    onSave={(val) => handleSaveField('moods', val)}
                />
            </View>

            <View style={styles.sectionCard}>
                <Text style={styles.sectionTitle}>Comptes connectés (OAuth 2.0)</Text>
                <Text style={styles.sectionSub}>
                    Lie ou délie Google, Facebook ou Intra 42 (impossible de délier ton seul moyen de connexion).
                </Text>
                {PROVIDERS.map((item) =>
                {
                    const isLinked = linkedProviders.includes(item.id);
                    let statusText = item.desc;
                    let actionButton = (
                        <SimpleButton
                            title="Lier"
                            onPress={() => handleLink(item.id)}
                            disabled={busy}
                            variant="outline"
                            compact
                        />
                    );
                    if (isLinked)
                    {
                        statusText = 'Compte lié à ton profil';
                        actionButton = (
                            <SimpleButton
                                title="Délier"
                                onPress={() => handleUnlink(item.id, item.name)}
                                disabled={busy}
                                variant="danger"
                                compact
                            />
                        );
                    }
                    return (
                        <View key={item.id} style={styles.listRow}>
                            <View style={styles.listRowText}>
                                <Text style={styles.listRowTitle}>{item.name}</Text>
                                <Text style={styles.listRowSub}>{statusText}</Text>
                            </View>
                            {actionButton}
                        </View>
                    );
                })}
            </View>

            <View style={styles.sectionCard}>
                <Text style={styles.sectionTitle}>Sécurité & sessions</Text>
                <Text style={styles.sectionSub}>
                    Définis un nouveau mot de passe ou révoque toutes tes sessions actives.
                </Text>
                <View style={styles.listRow}>
                    <View style={styles.listRowText}>
                        <Text style={styles.listRowTitle}>Mot de passe</Text>
                        <Text style={styles.listRowSub}>{passwordSubtitle}</Text>
                    </View>
                    <SimpleButton
                        title={passwordActionLabel}
                        onPress={() => setShowPasswordForm(!showPasswordForm)}
                        disabled={busy}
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
                                secureTextEntry
                                returnKeyType="next"
                            />
                        )}
                        <Field
                            label="Nouveau mot de passe"
                            value={newPassword}
                            onChangeText={setNewPassword}
                            placeholder="10+ car., Maj, min, chiffre, spécial"
                            autoCapitalize="none"
                            secureTextEntry
                            returnKeyType="done"
                            onSubmitEditing={handleSetPassword}
                        />
                        <View style={styles.profileActionsRow}>
                            <SimpleButton
                                title="Enregistrer le mot de passe"
                                onPress={handleSetPassword}
                                loading={busy}
                                compact
                            />
                            {profile.hasPassword && (
                                <SimpleButton
                                    title="Mot de passe oublié ?"
                                    onPress={() => onGoReset(profile.email ?? '')}
                                    disabled={busy}
                                    variant="outline"
                                    compact
                                />
                            )}
                        </View>
                    </View>
                )}
                <View style={styles.listRow}>
                    <View style={styles.listRowText}>
                        <Text style={styles.listRowTitle}>Appareils connectés</Text>
                        <Text style={styles.listRowSub}>Déconnecte tous les téléphones et navigateurs</Text>
                    </View>
                    <SimpleButton
                        title="Tout déconnecter"
                        onPress={handleConfirmLogoutAll}
                        disabled={busy}
                        variant="danger"
                        compact
                    />
                </View>
            </View>
        </View>
    );
}

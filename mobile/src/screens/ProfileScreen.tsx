/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   ProfileScreen.tsx                                  :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: adnen <adnen@student.42.fr>                +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/08 03:25:46 by adnen             #+#    #+#             */
/*   Updated: 2026/12/08 03:45:00 by adnen            ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { ApiError, authRequest, type TokenPair } from '../api/client';
import { type OAuthProvider, startOAuthLink, unlinkOAuthProvider } from '../api/oauth';
import { Field } from '../components/Field';
import { SimpleButton } from '../components/SimpleButton';
import { styles } from '../styles/styles';

interface UserProfile
{
    id: string;
    username: string;
    email?: string;
    isEmailVerified?: boolean;
    displayName: string | null;
    bio: string | null;
    friendsInfo?: { city?: string };
    privateInfo?: { phoneNumber?: string };
    musicPreferences?: { genres?: string[] };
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
}

const PROVIDERS: Array<{ id: OAuthProvider; name: string; desc: string }> = [
    { id: 'google', name: 'Google', desc: 'Connexion rapide avec ton compte Google' },
    { id: 'facebook', name: 'Facebook', desc: 'Connexion rapide avec ton compte Facebook' },
    { id: '42', name: 'Intra 42', desc: 'Connexion avec ton login étudiant 42' },
];

function parseGenres(raw: string): string[]
{
    return raw
        .split(',')
        .map((item) => item.trim())
        .filter((item) => item.length > 0);
}

function getInitials(profile: UserProfile): string
{
    const source = profile.displayName || profile.username;
    return source.slice(0, 2).toUpperCase();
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
}: ProfileScreenProps)
{
    const [profile, setProfile] = useState<UserProfile | null>(null);
    const [displayName, setDisplayName] = useState('');
    const [bio, setBio] = useState('');
    const [city, setCity] = useState('');
    const [phoneNumber, setPhoneNumber] = useState('');
    const [genresText, setGenresText] = useState('');
    const [loading, setLoading] = useState(true);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState(initialError);
    const [success, setSuccess] = useState(initialNotice);

    function fillForm(data: UserProfile)
    {
        setProfile(data);
        setDisplayName(data.displayName ?? '');
        setBio(data.bio ?? '');
        setCity(data.friendsInfo?.city ?? '');
        setPhoneNumber(data.privateInfo?.phoneNumber ?? '');
        setGenresText((data.musicPreferences?.genres ?? []).join(', '));
    }

    useEffect(() =>
    {
        async function loadProfile()
        {
            setLoading(true);
            try
            {
                const data = await authRequest<UserProfile>(
                    apiUrl,
                    '/users/me',
                    tokens,
                    onTokensRefreshed,
                );
                fillForm(data);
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
                    setError('Impossible de charger le profil');
            }
            finally
            {
                setLoading(false);
            }
        }
        void loadProfile();
    }, []);

    async function handleSave()
    {
        setBusy(true);
        setError('');
        setSuccess('');
        try
        {
            const updated = await authRequest<UserProfile>(
                apiUrl,
                '/users/me',
                tokens,
                onTokensRefreshed,
                {
                    method: 'PATCH',
                    body: {
                        displayName: displayName.trim(),
                        bio: bio.trim(),
                        friendsInfo: { city: city.trim() },
                        privateInfo: { phoneNumber: phoneNumber.trim() },
                        musicPreferences: { genres: parseGenres(genresText) },
                    },
                },
            );
            fillForm(updated);
            setSuccess('Profil enregistré !');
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
                setError('Erreur lors de la sauvegarde');
        }
        finally
        {
            setBusy(false);
        }
    }

    async function handleLink(provider: OAuthProvider)
    {
        setBusy(true);
        setError('');
        setSuccess('');
        try
        {
            const linked = await startOAuthLink(apiUrl, provider, tokens, onTokensRefreshed);
            if (linked)
                setSuccess(`Compte ${linked} lié avec succès !`);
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
                setError(`Impossible de lier ${provider}`);
        }
        finally
        {
            setBusy(false);
        }
    }

    async function handleUnlink(provider: OAuthProvider)
    {
        setBusy(true);
        setError('');
        setSuccess('');
        try
        {
            await unlinkOAuthProvider(apiUrl, provider, tokens, onTokensRefreshed);
            setSuccess(`Compte ${provider} délié.`);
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
                setError(`Impossible de délier ${provider}`);
        }
        finally
        {
            setBusy(false);
        }
    }

    if (loading)
        return <Text style={styles.footerText}>Chargement du profil...</Text>;

    let banner = null;
    if (success !== '')
    {
        banner = (
            <View style={styles.alertSuccess}>
                <Text style={styles.alertSuccessText}>{success}</Text>
            </View>
        );
    }
    if (error !== '')
    {
        banner = (
            <View style={styles.alertError}>
                <Text style={styles.alertErrorText}>{error}</Text>
            </View>
        );
    }

    let headerCard = null;
    if (profile)
    {
        let verifiedBadge = null;
        if (profile.isEmailVerified)
        {
            verifiedBadge = (
                <View style={styles.badgeOk}>
                    <Text style={styles.badgeOkText}>Vérifié</Text>
                </View>
            );
        }
        headerCard = (
            <View style={styles.sectionCard}>
                <View style={styles.profileHeader}>
                    <View style={styles.avatar}>
                        <Text style={styles.avatarText}>{getInitials(profile)}</Text>
                    </View>
                    <View style={styles.profileMeta}>
                        <Text style={styles.profileName}>
                            {profile.displayName || profile.username}
                        </Text>
                        <Text style={styles.profileHandle}>
                            @{profile.username} · {profile.email}
                        </Text>
                    </View>
                    {verifiedBadge}
                </View>
            </View>
        );
    }

    return (
        <View style={styles.settingsWrap}>
            {headerCard}
            {banner}

            <View style={styles.sectionCard}>
                <Text style={styles.sectionTitle}>Informations du profil</Text>
                <Text style={styles.sectionSub}>
                    Gère tes 4 niveaux de visibilité (public, amis, privé et préférences musicales).
                </Text>

                <Text style={styles.groupLabel}>Public</Text>
                <Field label="Nom affiché" value={displayName} onChangeText={setDisplayName} placeholder="Adnen" />
                <Field label="Bio" value={bio} onChangeText={setBio} placeholder="Fan de techno et jazz" />

                <Text style={styles.groupLabel}>Amis uniquement</Text>
                <Field label="Ville" value={city} onChangeText={setCity} placeholder="Paris" />

                <Text style={styles.groupLabel}>Privé (toi uniquement)</Text>
                <Field label="Téléphone" value={phoneNumber} onChangeText={setPhoneNumber} placeholder="+33600000000" />

                <Text style={styles.groupLabel}>Préférences musicales</Text>
                <Field
                    label="Genres favoris (séparés par des virgules)"
                    value={genresText}
                    onChangeText={setGenresText}
                    placeholder="Techno, Jazz, Hip-Hop"
                />

                <SimpleButton title="Enregistrer les modifications" onPress={handleSave} loading={busy} />
            </View>

            <View style={styles.sectionCard}>
                <Text style={styles.sectionTitle}>Comptes connectés (OAuth 2.0)</Text>
                <Text style={styles.sectionSub}>
                    Lie ou délie Google, Facebook ou Intra 42 (impossible de délier ton seul moyen de connexion).
                </Text>
                {PROVIDERS.map((item) => (
                    <View key={item.id} style={styles.listRow}>
                        <View style={styles.listRowText}>
                            <Text style={styles.listRowTitle}>{item.name}</Text>
                            <Text style={styles.listRowSub}>{item.desc}</Text>
                        </View>
                        <View style={styles.rowActions}>
                            <SimpleButton
                                title="Lier"
                                onPress={() => handleLink(item.id)}
                                disabled={busy}
                                variant="outline"
                                compact
                            />
                            <SimpleButton
                                title="Délier"
                                onPress={() => handleUnlink(item.id)}
                                disabled={busy}
                                variant="danger"
                                compact
                            />
                        </View>
                    </View>
                ))}
            </View>

            <View style={styles.sectionCard}>
                <Text style={styles.sectionTitle}>Sécurité & sessions</Text>
                <Text style={styles.sectionSub}>
                    Définis un nouveau mot de passe ou révoque toutes tes sessions actives.
                </Text>
                <View style={styles.listRow}>
                    <View style={styles.listRowText}>
                        <Text style={styles.listRowTitle}>Mot de passe</Text>
                        <Text style={styles.listRowSub}>Reçois un lien de réinitialisation par mail</Text>
                    </View>
                    <SimpleButton
                        title="Réinitialiser"
                        onPress={() => onGoReset(profile?.email ?? '')}
                        variant="outline"
                        compact
                    />
                </View>
                <View style={styles.listRow}>
                    <View style={styles.listRowText}>
                        <Text style={styles.listRowTitle}>Appareils connectés</Text>
                        <Text style={styles.listRowSub}>Déconnecte tous les téléphones et navigateurs</Text>
                    </View>
                    <SimpleButton
                        title="Tout déconnecter"
                        onPress={onLogoutAll}
                        variant="danger"
                        compact
                    />
                </View>
            </View>
        </View>
    );
}

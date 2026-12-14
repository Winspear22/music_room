/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   LinkAccountScreen.tsx                              :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: adnen <adnen@student.42.fr>                +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/08 07:05:00 by adnen             #+#    #+#             */
/*   Updated: 2026/12/14 05:10:00 by adnen            ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import { Ionicons } from '@expo/vector-icons';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Text, View, type ViewStyle } from 'react-native';
import { authRequest, type TokenPair } from '../api/client';
import {
    buildLinkIssueFromError,
    formatProviderLabel,
    getLinkedProviders,
    isSessionExpiredError,
    type OAuthLinkIssue,
    type OAuthProvider,
    startOAuthLink,
} from '../api/oauth';
import { AlertBanner } from '../components/AlertBanner';
import { useConfirm } from '../components/ConfirmModal';
import { ProviderLogo } from '../components/OAuthButton';
import { SimpleButton } from '../components/SimpleButton';
import { UserAvatar } from '../components/UserAvatar';
import { COLORS, styles } from '../styles/styles';

interface ActiveAccountSummary
{
    username: string;
    email?: string;
    displayName: string | null;
    avatarUrl: string | null;
}

interface LinkAccountScreenProps
{
    apiUrl: string;
    tokens: TokenPair;
    initialIssue: OAuthLinkIssue;
    onTokensRefreshed: (next: TokenPair) => Promise<void>;
    onSessionExpired: () => Promise<void>;
    onLinkedSuccess: (provider: OAuthProvider) => void;
    onSwitchAccount: () => Promise<void>;
    onBackToProfile: () => void;
}

const PROVIDERS: Array<{ id: OAuthProvider; name: string; desc: string }> = [
    { id: 'google', name: 'Google', desc: 'Ouvre le sélecteur de compte Gmail' },
    { id: 'facebook', name: 'Facebook', desc: 'Associe un profil Facebook disponible' },
    { id: '42', name: 'Intra 42', desc: 'Associe un login étudiant 42 disponible' },
];

function getProviderTip(provider: OAuthProvider | null): string
{
    if (provider === 'google')
        return 'Astuce : en cliquant ci-dessous, Google ouvrira directement le sélecteur pour te laisser choisir une autre adresse Gmail.';
    if (provider === 'facebook')
        return 'Astuce : si Facebook reprend automatiquement le même profil, change de compte sur facebook.com dans un autre onglet puis réessaie.';
    if (provider === '42')
        return 'Astuce : si l\'Intra 42 reprend automatiquement la même session, déconnecte-toi sur profile.intra.42.fr puis réessaie.';
    return 'Astuce : vérifie que le compte externe choisi n\'est pas déjà associé à un autre profil Music Room.';
}

export function LinkAccountScreen({
    apiUrl,
    tokens,
    initialIssue,
    onTokensRefreshed,
    onSessionExpired,
    onLinkedSuccess,
    onSwitchAccount,
    onBackToProfile,
}: LinkAccountScreenProps)
{
    const { confirm } = useConfirm();
    const tokensRef = useRef<TokenPair>(tokens);
    tokensRef.current = tokens;
    const mountedRef = useRef(true);

    const [account, setAccount] = useState<ActiveAccountSummary | null>(null);
    const [linkedProviders, setLinkedProviders] = useState<OAuthProvider[]>([]);
    const [issue, setIssue] = useState<OAuthLinkIssue>(initialIssue);
    const [loadError, setLoadError] = useState('');
    const [loading, setLoading] = useState(true);
    const [busyProvider, setBusyProvider] = useState<string | null>(null);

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
        setIssue(initialIssue);
    }, [initialIssue]);

    async function syncTokens(next: TokenPair): Promise<void>
    {
        tokensRef.current = next;
        await onTokensRefreshed(next);
    }

    async function loadCurrentAccount(): Promise<void>
    {
        setLoading(true);
        setLoadError('');
        try
        {
            const [me, providers] = await Promise.all([
                authRequest<ActiveAccountSummary>(apiUrl, '/users/me', tokensRef.current, syncTokens),
                getLinkedProviders(apiUrl, tokensRef.current, syncTokens),
            ]);
            if (!mountedRef.current)
                return;
            setAccount(me);
            setLinkedProviders(providers);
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
            if (err instanceof Error)
                setLoadError(err.message);
            else
                setLoadError('Impossible de charger les informations de ton compte actif.');
        }
        finally
        {
            if (mountedRef.current)
                setLoading(false);
        }
    }

    useEffect(() =>
    {
        void loadCurrentAccount();
    }, [apiUrl]);

    async function handleRetryLink(provider: OAuthProvider)
    {
        if (busyProvider !== null)
            return;
        setBusyProvider(provider);
        try
        {
            const result = await startOAuthLink(apiUrl, provider, tokensRef.current, syncTokens);
            if (!result || result.cancelled)
                return;
            if (result.linked)
            {
                onLinkedSuccess(result.linked);
                return;
            }
            if (result.issue)
            {
                setIssue(result.issue);
                void loadCurrentAccount();
            }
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
            setIssue(buildLinkIssueFromError(err, provider));
        }
        finally
        {
            if (mountedRef.current)
                setBusyProvider(null);
        }
    }

    async function handleConfirmSwitch()
    {
        if (busyProvider !== null)
            return;
        const confirmed = await confirm({
            title: 'Changer de compte Music Room ?',
            message: 'Tu vas être déconnecté de ta session actuelle pour pouvoir te connecter à l\'autre compte.',
            confirmLabel: 'Me déconnecter',
            destructive: true,
        });
        if (!confirmed)
            return;
        setBusyProvider('switch');
        try
        {
            await onSwitchAccount();
        }
        finally
        {
            if (mountedRef.current)
                setBusyProvider(null);
        }
    }

    let headingName = 'Ton compte actuel';
    if (account)
        headingName = account.displayName || account.username;

    let identityMeta = '';
    if (account)
    {
        identityMeta = `@${account.username}`;
        if (account.email)
            identityMeta = `${identityMeta} · ${account.email}`;
    }

    let showSwitchCard = false;
    if (issue.reason === 'already_linked_other')
        showSwitchCard = true;

    return (
        <View style={styles.settingsWrap}>
            <View style={styles.backRow}>
                <SimpleButton
                    title="Retour à mon profil"
                    icon="arrow-back"
                    onPress={onBackToProfile}
                    disabled={busyProvider !== null}
                    variant="outline"
                    compact
                />
            </View>

            <View style={styles.sessionBanner}>
                <View style={styles.sessionPill}>
                    <View style={styles.sessionPillDot} />
                    <Text style={styles.sessionPillText}>
                        Session active — tu es toujours connecté
                    </Text>
                </View>

                {loading && (
                    <View style={styles.profileHeader}>
                        <ActivityIndicator size="small" color={COLORS.success} />
                        <Text style={[styles.listRowSub, { color: COLORS.textSecondary }]}>
                            Chargement de ton compte actif...
                        </Text>
                    </View>
                )}

                {!loading && loadError !== '' && (
                    <AlertBanner
                        kind="error"
                        message={loadError}
                        onDismiss={() => setLoadError('')}
                        actionLabel="Réessayer"
                        onAction={() => void loadCurrentAccount()}
                    />
                )}

                {!loading && account && (
                    <View style={styles.profileHeader}>
                        <UserAvatar
                            username={account.username}
                            displayName={account.displayName}
                            avatarUrl={account.avatarUrl}
                            size="sm"
                        />
                        <View style={styles.profileMeta}>
                            <Text style={styles.listRowTitle} numberOfLines={1}>
                                {headingName}
                            </Text>
                            <Text style={styles.listRowSub} numberOfLines={1}>
                                {identityMeta}
                            </Text>
                        </View>
                    </View>
                )}

                {!loading && account && (
                    <View style={styles.chipList}>
                        {linkedProviders.map((provider) => (
                            <View
                                key={provider}
                                style={[
                                    styles.badgePill,
                                    { backgroundColor: COLORS.successBg, borderColor: COLORS.successBorder },
                                ]}
                            >
                                <ProviderLogo provider={provider} size={13} />
                                <Text style={[styles.badgePillText, { color: COLORS.successText }]}>
                                    {formatProviderLabel(provider)}
                                </Text>
                            </View>
                        ))}
                        {linkedProviders.length === 0 && (
                            <View style={styles.badgePill}>
                                <Text style={styles.badgePillText}>Email & mot de passe</Text>
                            </View>
                        )}
                    </View>
                )}

                <Text style={[styles.listRowSub, { color: COLORS.textSecondary }]}>
                    Cette page sert uniquement à associer un compte externe à ton profil ci-dessus. Aucune donnée n'a été modifiée.
                </Text>
            </View>

            <View style={styles.issueCard}>
                <View style={styles.sectionTitleRow}>
                    <Ionicons name="alert-circle" size={20} color={COLORS.warning} />
                    <Text style={styles.issueTitle}>{issue.title}</Text>
                </View>
                <Text style={styles.issueMessage}>{issue.message}</Text>
                <View style={styles.lockBox}>
                    <Ionicons name="bulb-outline" size={18} color={COLORS.accent} />
                    <Text style={styles.lockText}>{getProviderTip(issue.provider)}</Text>
                </View>
            </View>

            {account && (
                <View style={styles.sectionCard}>
                    <Text style={[styles.sectionTitle, { marginBottom: 4 }]}>
                        Choisir le compte à lier
                    </Text>
                    <Text style={styles.sectionSub}>
                        Sélectionne le service externe à associer à {headingName} :
                    </Text>

                    {PROVIDERS.map((item) =>
                    {
                        const isLinked = linkedProviders.includes(item.id);
                        const isFailedTarget = issue.provider === item.id;

                        let rowStyle: ViewStyle = styles.listRow;
                        if (isFailedTarget && !isLinked)
                            rowStyle = styles.linkRowHighlight;

                        let buttonTitle = `Lier ${item.name}`;
                        let buttonVariant: 'primary' | 'outline' = 'outline';
                        if (isFailedTarget)
                        {
                            buttonVariant = 'primary';
                            if (issue.reason === 'already_linked_other')
                                buttonTitle = `Autre ${item.name}`;
                            else
                                buttonTitle = 'Réessayer';
                        }

                        let statusText = item.desc;
                        if (isLinked)
                            statusText = 'Déjà associé à ta session actuelle';
                        else if (isFailedTarget && issue.reason === 'already_linked_other')
                            statusText = 'Le compte choisi appartient déjà à un autre profil';

                        return (
                            <View key={item.id} style={rowStyle}>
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
                                {isLinked && (
                                    <View
                                        style={[
                                            styles.badgePill,
                                            { backgroundColor: COLORS.successBg, borderColor: COLORS.successBorder },
                                        ]}
                                    >
                                        <Ionicons name="checkmark" size={14} color={COLORS.successText} />
                                        <Text style={[styles.badgePillText, { color: COLORS.successText }]}>
                                            Lié
                                        </Text>
                                    </View>
                                )}
                                {!isLinked && (
                                    <SimpleButton
                                        title={buttonTitle}
                                        onPress={() => void handleRetryLink(item.id)}
                                        loading={busyProvider === item.id}
                                        disabled={busyProvider !== null}
                                        variant={buttonVariant}
                                        compact
                                    />
                                )}
                            </View>
                        );
                    })}

                    <View style={styles.actionsWrap}>
                        <SimpleButton
                            title="Retourner sur mon profil"
                            onPress={onBackToProfile}
                            disabled={busyProvider !== null}
                            variant="outline"
                            compact
                        />
                    </View>
                </View>
            )}

            {showSwitchCard && (
                <View style={styles.sectionCard}>
                    <Text style={styles.listRowTitle}>
                        Tu voulais plutôt ouvrir cet autre compte ?
                    </Text>
                    <Text style={[styles.listRowSub, { marginTop: 4 }]}>
                        Si tu souhaites basculer sur le compte Music Room déjà relié à cet accès externe, déconnecte-toi d'abord de ta session actuelle.
                    </Text>
                    <View style={styles.actionsWrap}>
                        <SimpleButton
                            title="Me déconnecter pour changer de compte"
                            icon="log-out-outline"
                            onPress={() => void handleConfirmSwitch()}
                            loading={busyProvider === 'switch'}
                            disabled={busyProvider !== null}
                            variant="danger"
                            compact
                        />
                    </View>
                </View>
            )}
        </View>
    );
}

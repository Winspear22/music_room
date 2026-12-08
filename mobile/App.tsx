/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   App.tsx                                            :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: adnen <adnen@student.42.fr>                +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/07 06:35:25 by adnen             #+#    #+#             */
/*   Updated: 2026/12/08 04:12:00 by adnen            ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
import { Platform, Pressable, ScrollView, Text, useWindowDimensions, View } from 'react-native';
import { apiRequest, authRequest, DEFAULT_API_URL, type TokenPair } from './src/api/client';
import { UUID_RE } from './src/api/friends';
import {
    formatProviderLabel,
    handleWebOAuthCallback,
    type OAuthLinkIssue,
    type OAuthProvider,
} from './src/api/oauth';
import {
    clearTokens,
    loadApiUrl,
    loadTokens,
    saveApiUrl,
    saveTokens,
    type StoredTokens,
} from './src/api/storage';
import { SimpleButton } from './src/components/SimpleButton';
import { FriendsScreen } from './src/screens/FriendsScreen';
import { HomeScreen, WipSection } from './src/screens/HomeScreen';
import { LinkAccountScreen } from './src/screens/LinkAccountScreen';
import { LoginScreen } from './src/screens/LoginScreen';
import { ProfileScreen } from './src/screens/ProfileScreen';
import { RegisterScreen } from './src/screens/RegisterScreen';
import { ResetPasswordScreen } from './src/screens/ResetPasswordScreen';
import { UserProfileScreen } from './src/screens/UserProfileScreen';
import { VerifyEmailScreen } from './src/screens/VerifyEmailScreen';
import { styles } from './src/styles/styles';

export type Screen =
    | 'home'
    | 'rooms'
    | 'playlists'
    | 'friends'
    | 'userProfile'
    | 'login'
    | 'register'
    | 'verify'
    | 'reset'
    | 'profile'
    | 'linkAccount';

const SCREEN_PATHS: Record<Screen, string> = {
    home: '/',
    rooms: '/rooms',
    playlists: '/playlists',
    friends: '/friends',
    userProfile: '/friends',
    login: '/login',
    register: '/register',
    verify: '/verify-email',
    reset: '/reset-password',
    profile: '/profile',
    linkAccount: '/profile/link',
};

const APP_TABS: Array<{ id: Screen; label: string; icon: string }> = [
    { id: 'home', label: 'Accueil', icon: '♪' },
    { id: 'rooms', label: 'Salles', icon: '★' },
    { id: 'playlists', label: 'Playlists', icon: '≡' },
    { id: 'friends', label: 'Amis', icon: '☺' },
    { id: 'profile', label: 'Profil', icon: '●' },
];

function parseUserProfilePath(pathname: string): string | null
{
    const clean = pathname.replace(/\/+$/, '');
    const match = /^\/users\/([^/]+)$/.exec(clean);
    if (match && UUID_RE.test(match[1]))
        return match[1];
    return null;
}

function pathToScreen(pathname: string): Screen
{
    const clean = pathname.replace(/\/+$/, '') || '/';
    if (parseUserProfilePath(clean))
        return 'userProfile';
    if (clean === '/rooms')
        return 'rooms';
    if (clean === '/playlists')
        return 'playlists';
    if (clean === '/friends')
        return 'friends';
    if (clean === '/login')
        return 'login';
    if (clean === '/register')
        return 'register';
    if (clean === '/verify-email')
        return 'verify';
    if (clean === '/reset-password')
        return 'reset';
    if (clean === '/profile/link')
        return 'linkAccount';
    if (clean === '/profile')
        return 'profile';
    return 'home';
}

function isProtectedScreen(target: Screen): boolean
{
    return (
        target === 'profile'
        || target === 'linkAccount'
        || target === 'friends'
        || target === 'userProfile'
    );
}

function isGuestOnlyScreen(target: Screen): boolean
{
    return target === 'login' || target === 'register';
}

function syncWebUrl(next: Screen, replace = false, viewedUserId: string | null = null): void
{
    if (Platform.OS !== 'web')
        return;
    let target = SCREEN_PATHS[next];
    if (next === 'userProfile' && viewedUserId && UUID_RE.test(viewedUserId))
        target = `/users/${encodeURIComponent(viewedUserId)}`;
    if (window.location.pathname === target && window.location.search === '')
        return;
    if (replace)
    {
        window.history.replaceState({}, '', target);
        return;
    }
    window.history.pushState({}, '', target);
}

export default function App()
{
    const { width } = useWindowDimensions();
    const isCompact = Platform.OS !== 'web' || width < 640;

    const [screen, setScreen] = useState<Screen>('home');
    const [viewedUserId, setViewedUserId] = useState<string | null>(null);
    const [apiUrl, setApiUrl] = useState(DEFAULT_API_URL);
    const [pendingEmail, setPendingEmail] = useState('');
    const [pendingToken, setPendingToken] = useState('');
    const [tokens, setTokens] = useState<StoredTokens | null>(null);
    const tokensRef = useRef<StoredTokens | null>(null);
    tokensRef.current = tokens;
    const [flashNotice, setFlashNotice] = useState('');
    const [flashError, setFlashError] = useState('');
    const [linkIssue, setLinkIssue] = useState<OAuthLinkIssue | null>(null);
    const linkIssueRef = useRef<OAuthLinkIssue | null>(null);
    linkIssueRef.current = linkIssue;
    const [booting, setBooting] = useState(true);

    async function handleTokensRefreshed(next: TokenPair)
    {
        await saveTokens(next);
        tokensRef.current = next;
        setTokens(next);
    }

    function navigate(next: Screen, replace = false, nextUserId: string | null = null)
    {
        setViewedUserId(nextUserId);
        setScreen(next);
        syncWebUrl(next, replace, nextUserId);
    }

    function goTo(next: Screen)
    {
        setFlashError('');
        setFlashNotice('');
        setPendingToken('');
        setLinkIssue(null);
        if (isProtectedScreen(next) && !tokensRef.current)
        {
            navigate('login');
            return;
        }
        if (isGuestOnlyScreen(next) && tokensRef.current)
        {
            navigate('profile');
            return;
        }
        navigate(next);
    }

    function handleLinkIssue(issue: OAuthLinkIssue)
    {
        setFlashError('');
        setFlashNotice('');
        setLinkIssue(issue);
        navigate('linkAccount');
    }

    function handleLinkedFromIssueScreen(provider: OAuthProvider)
    {
        setLinkIssue(null);
        setFlashError('');
        setFlashNotice(`Compte ${formatProviderLabel(provider)} lié avec succès !`);
        navigate('profile', true);
    }

    function handleViewUser(userId: string)
    {
        if (!UUID_RE.test(userId))
            return;
        setFlashError('');
        setFlashNotice('');
        navigate('userProfile', false, userId);
    }

    function handleBackFromUserProfile(notice?: string)
    {
        setFlashError('');
        setFlashNotice(notice ?? '');
        navigate('friends');
    }

    // Boutons Précédent / Suivant du navigateur Web
    useEffect(() =>
    {
        if (Platform.OS !== 'web')
            return undefined;
        function handlePopState()
        {
            setFlashError('');
            setFlashNotice('');
            const requested = pathToScreen(window.location.pathname);
            if (isProtectedScreen(requested) && !tokensRef.current)
            {
                navigate('login', true);
                return;
            }
            if (isGuestOnlyScreen(requested) && tokensRef.current)
            {
                navigate('profile', true);
                return;
            }
            if (requested === 'linkAccount' && !linkIssueRef.current)
            {
                navigate('profile', true);
                return;
            }
            setViewedUserId(parseUserProfilePath(window.location.pathname));
            setScreen(requested);
        }
        window.addEventListener('popstate', handlePopState);
        return () => window.removeEventListener('popstate', handlePopState);
    }, []);

    useEffect(() =>
    {
        async function restoreSession()
        {
            let savedTokens: StoredTokens | null = null;
            try
            {
                const activeUrl = (await loadApiUrl()) ?? DEFAULT_API_URL;
                setApiUrl(activeUrl);
                savedTokens = await loadTokens();
                if (savedTokens)
                    setTokens(savedTokens);

                // Liens directs depuis Mailpit (/verify-email?token=... ou /reset-password?token=...)
                if (Platform.OS === 'web')
                {
                    const initialScreen = pathToScreen(window.location.pathname);
                    const params = new URLSearchParams(window.location.search);
                    const mailToken = params.get('token');
                    if ((initialScreen === 'verify' || initialScreen === 'reset') && mailToken)
                    {
                        setPendingToken(mailToken);
                        navigate(initialScreen, true);
                        return;
                    }
                }

                const outcome = await handleWebOAuthCallback(
                    activeUrl,
                    savedTokens,
                    handleTokensRefreshed,
                );
                if (outcome?.sessionExpired)
                {
                    await clearTokens();
                    setTokens(null);
                    setFlashError(outcome.error ?? 'Ta session a expiré. Reconnecte-toi.');
                    navigate('login', true);
                    return;
                }
                if (outcome?.linkIssue && savedTokens)
                {
                    setLinkIssue(outcome.linkIssue);
                    navigate('linkAccount', true);
                    return;
                }
                if (outcome?.error)
                {
                    setFlashError(outcome.error);
                    if (savedTokens)
                        navigate('profile', true);
                    else
                        navigate('login', true);
                    return;
                }
                if (outcome?.tokens)
                {
                    await saveTokens(outcome.tokens);
                    setTokens(outcome.tokens);
                    navigate('home', true);
                    return;
                }
                if (outcome?.linkedProvider)
                {
                    setFlashNotice(`Compte ${formatProviderLabel(outcome.linkedProvider)} lié avec succès !`);
                    navigate('profile', true);
                    return;
                }

                if (Platform.OS === 'web')
                {
                    const requested = pathToScreen(window.location.pathname);
                    if (isProtectedScreen(requested) && !savedTokens)
                        navigate('login', true);
                    else if (isGuestOnlyScreen(requested) && savedTokens)
                        navigate('profile', true);
                    else if (requested === 'linkAccount')
                        navigate('profile', true);
                    else
                        navigate(requested, true, parseUserProfilePath(window.location.pathname));
                }
            }
            catch (err)
            {
                if (err instanceof Error)
                    setFlashError(err.message);
                else
                    setFlashError('Erreur lors du chargement de la session.');
                if (savedTokens)
                    navigate('profile', true);
                else
                    navigate('login', true);
            }
            finally
            {
                setBooting(false);
            }
        }
        void restoreSession();
    }, []);

    function handleChangeApiUrl(url: string)
    {
        setApiUrl(url);
        void saveApiUrl(url);
    }

    function handleRegistered(email: string)
    {
        setPendingEmail(email);
        goTo('verify');
    }

    function handleOpenVerify(email = '')
    {
        if (email)
            setPendingEmail(email);
        goTo('verify');
    }

    function handleOpenReset(email = '')
    {
        if (email)
            setPendingEmail(email);
        goTo('reset');
    }

    async function handlePasswordResetDone()
    {
        await clearTokens();
        tokensRef.current = null;
        setTokens(null);
    }

    function handleBackFromReset()
    {
        if (tokens)
        {
            goTo('profile');
            return;
        }
        goTo('login');
    }

    async function handleLoginSuccess(nextTokens: StoredTokens)
    {
        await saveTokens(nextTokens);
        tokensRef.current = nextTokens;
        setTokens(nextTokens);
        goTo('home');
    }

    async function handleSessionExpired()
    {
        await clearTokens();
        tokensRef.current = null;
        setTokens(null);
        goTo('login');
    }

    async function handleLogout()
    {
        if (tokens)
        {
            try
            {
                await apiRequest(apiUrl, '/auth/logout', {
                    method: 'POST',
                    body: { refreshToken: tokens.refreshToken },
                });
            }
            catch
            {
                // On déconnecte quand même en local
            }
        }
        await handleSessionExpired();
    }

    async function handleLogoutAll()
    {
        if (tokens)
        {
            try
            {
                await authRequest(apiUrl, '/auth/logout-all', tokens, handleTokensRefreshed, {
                    method: 'POST',
                });
            }
            catch
            {
                // On déconnecte quand même en local
            }
        }
        await handleSessionExpired();
    }

    function renderNavbarActions()
    {
        if (tokens)
        {
            if (isCompact)
            {
                return (
                    <SimpleButton title="Déconnexion" onPress={handleLogout} variant="outline" compact />
                );
            }
            return (
                <View style={styles.navActions}>
                    {APP_TABS.map((tab) =>
                    {
                        const active = screen === tab.id
                            || (tab.id === 'profile' && screen === 'linkAccount')
                            || (tab.id === 'friends' && screen === 'userProfile');
                        return (
                            <Pressable key={tab.id} onPress={() => goTo(tab.id)}>
                                <Text style={[styles.navLink, active && styles.navLinkActive]}>
                                    {tab.label}
                                </Text>
                            </Pressable>
                        );
                    })}
                    <SimpleButton title="Déconnexion" onPress={handleLogout} variant="outline" compact />
                </View>
            );
        }

        return (
            <View style={styles.navActions}>
                <Pressable onPress={() => goTo('login')}>
                    <Text style={[styles.navLink, screen === 'login' && styles.navLinkActive]}>
                        Connexion
                    </Text>
                </Pressable>
                <SimpleButton title="S'inscrire" onPress={() => goTo('register')} compact />
            </View>
        );
    }

    function renderBottomTabs()
    {
        if (!tokens || !isCompact)
            return null;

        return (
            <View style={styles.tabBar}>
                {APP_TABS.map((tab) =>
                {
                    const active = screen === tab.id
                        || (tab.id === 'profile' && screen === 'linkAccount')
                        || (tab.id === 'friends' && screen === 'userProfile');
                    return (
                        <Pressable key={tab.id} style={styles.tabItem} onPress={() => goTo(tab.id)}>
                            <Text style={[styles.tabIcon, active && styles.tabActive]}>{tab.icon}</Text>
                            <Text style={[styles.tabLabel, active && styles.tabActive]}>{tab.label}</Text>
                        </Pressable>
                    );
                })}
            </View>
        );
    }

    function renderBody()
    {
        if (booting)
        {
            return (
                <View style={styles.centerLoading}>
                    <Text style={styles.footerText}>Chargement...</Text>
                </View>
            );
        }

        if (screen === 'home')
        {
            return (
                <ScrollView style={styles.pageScroll} contentContainerStyle={styles.pageScrollContent}>
                    <HomeScreen
                        isAuthenticated={tokens !== null}
                        onGoLogin={() => goTo('login')}
                        onGoRegister={() => goTo('register')}
                        onGoProfile={() => goTo('profile')}
                        onOpenTab={(tab) => goTo(tab)}
                    />
                </ScrollView>
            );
        }

        if (screen === 'rooms')
        {
            return (
                <ScrollView style={styles.pageScroll} contentContainerStyle={styles.pageScrollContent}>
                    <WipSection
                        title="Salles & Votes (V.2.1)"
                        description="Ici tu pourras rejoindre des événements musicaux publics ou privés et voter en temps réel pour le prochain morceau."
                        onGoHome={() => goTo('home')}
                    />
                </ScrollView>
            );
        }

        if (screen === 'playlists')
        {
            return (
                <ScrollView style={styles.pageScroll} contentContainerStyle={styles.pageScrollContent}>
                    <WipSection
                        title="Playlists collaboratives (V.2.3)"
                        description="Ici tu pourras créer et éditer des playlists à plusieurs en direct avec gestion des licences."
                        onGoHome={() => goTo('home')}
                    />
                </ScrollView>
            );
        }

        if (screen === 'friends' && tokens)
        {
            return (
                <ScrollView style={styles.pageScroll} contentContainerStyle={styles.pageScrollContent}>
                    <FriendsScreen
                        apiUrl={apiUrl}
                        tokens={tokens}
                        initialNotice={flashNotice}
                        onTokensRefreshed={handleTokensRefreshed}
                        onSessionExpired={handleSessionExpired}
                        onViewUser={handleViewUser}
                    />
                </ScrollView>
            );
        }

        if (screen === 'userProfile' && tokens && viewedUserId)
        {
            return (
                <ScrollView style={styles.pageScroll} contentContainerStyle={styles.pageScrollContent}>
                    <UserProfileScreen
                        apiUrl={apiUrl}
                        userId={viewedUserId}
                        tokens={tokens}
                        onTokensRefreshed={handleTokensRefreshed}
                        onSessionExpired={handleSessionExpired}
                        onBack={handleBackFromUserProfile}
                    />
                </ScrollView>
            );
        }

        if (screen === 'linkAccount' && tokens && linkIssue)
        {
            return (
                <ScrollView style={styles.pageScroll} contentContainerStyle={styles.pageScrollContent}>
                    <LinkAccountScreen
                        apiUrl={apiUrl}
                        tokens={tokens}
                        initialIssue={linkIssue}
                        onTokensRefreshed={handleTokensRefreshed}
                        onSessionExpired={handleSessionExpired}
                        onLinkedSuccess={handleLinkedFromIssueScreen}
                        onSwitchAccount={handleLogout}
                        onBackToProfile={() => goTo('profile')}
                    />
                </ScrollView>
            );
        }

        if (screen === 'profile' && tokens)
        {
            return (
                <ScrollView style={styles.pageScroll} contentContainerStyle={styles.pageScrollContent}>
                    <ProfileScreen
                        apiUrl={apiUrl}
                        tokens={tokens}
                        initialNotice={flashNotice}
                        initialError={flashError}
                        onTokensRefreshed={handleTokensRefreshed}
                        onLogoutAll={handleLogoutAll}
                        onSessionExpired={handleSessionExpired}
                        onGoReset={handleOpenReset}
                        onLinkIssue={handleLinkIssue}
                    />
                </ScrollView>
            );
        }

        let authCard = (
            <LoginScreen
                apiUrl={apiUrl}
                initialEmail={pendingEmail}
                initialError={flashError}
                onChangeApiUrl={handleChangeApiUrl}
                onLoginSuccess={handleLoginSuccess}
                onGoRegister={() => goTo('register')}
                onGoVerify={handleOpenVerify}
                onGoReset={() => handleOpenReset()}
            />
        );

        if (screen === 'register')
        {
            authCard = (
                <RegisterScreen
                    apiUrl={apiUrl}
                    onRegistered={handleRegistered}
                    onLoginSuccess={handleLoginSuccess}
                    onBackToLogin={() => goTo('login')}
                />
            );
        }
        if (screen === 'verify')
        {
            authCard = (
                <VerifyEmailScreen
                    apiUrl={apiUrl}
                    initialEmail={pendingEmail}
                    initialToken={pendingToken}
                    onBackToLogin={() => goTo('login')}
                />
            );
        }
        if (screen === 'reset')
        {
            authCard = (
                <ResetPasswordScreen
                    apiUrl={apiUrl}
                    initialEmail={pendingEmail}
                    initialToken={pendingToken}
                    onBack={handleBackFromReset}
                    onResetDone={handlePasswordResetDone}
                />
            );
        }

        return (
            <ScrollView style={styles.authScroll} contentContainerStyle={styles.authScrollContent}>
                {authCard}
            </ScrollView>
        );
    }

    return (
        <View style={styles.shell}>
            <View style={styles.navbar}>
                <View style={styles.navbarInner}>
                    <Pressable style={styles.brand} onPress={() => goTo('home')}>
                        <View style={styles.brandBadge}>
                            <Text style={styles.brandIcon}>♪</Text>
                        </View>
                        <Text style={styles.brandName}>Music Room</Text>
                    </Pressable>
                    {renderNavbarActions()}
                </View>
            </View>
            {renderBody()}
            {renderBottomTabs()}
            <StatusBar style="dark" />
        </View>
    );
}

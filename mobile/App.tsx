/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   App.tsx                                            :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: adnen <adnen@student.42.fr>                +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/07 06:35:25 by adnen             #+#    #+#             */
/*   Updated: 2026/12/14 04:45:00 by adnen            ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
import {
    BackHandler,
    Platform,
    Pressable,
    ScrollView,
    Text,
    useWindowDimensions,
    View,
} from 'react-native';
import {
    apiRequest,
    authRequest,
    clearInFlightRefresh,
    DEFAULT_API_URL,
    isHttpUrl,
    type TokenPair,
} from './src/api/client';
import { UUID_RE } from './src/api/friends';
import {
    formatProviderLabel,
    handleWebOAuthCallback,
    type OAuthLinkIssue,
    type OAuthProvider,
} from './src/api/oauth';
import {
    clearOAuthPendingState,
    clearStoredLinkIssue,
    clearTokens,
    loadApiUrl,
    loadStoredLinkIssue,
    loadTokens,
    saveApiUrl,
    saveStoredLinkIssue,
    saveTokens,
    type StoredTokens,
    subscribeWebTokenSync,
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

function parseStoredLinkIssue(raw: string | null): OAuthLinkIssue | null
{
    if (!raw)
        return null;
    try
    {
        const parsed = JSON.parse(raw) as Partial<OAuthLinkIssue>;
        if (!parsed || typeof parsed !== 'object')
            return null;
        if (typeof parsed.title !== 'string' || typeof parsed.message !== 'string')
            return null;
        if (typeof parsed.reason !== 'string')
            return null;
        let provider: OAuthProvider | null = null;
        if (parsed.provider === 'google' || parsed.provider === 'facebook' || parsed.provider === '42')
            provider = parsed.provider;
        return {
            provider,
            reason: parsed.reason,
            title: parsed.title,
            message: parsed.message,
        };
    }
    catch
    {
        return null;
    }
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
    const screenRef = useRef<Screen>('home');
    screenRef.current = screen;
    const [viewedUserId, setViewedUserId] = useState<string | null>(null);
    const [apiUrl, setApiUrl] = useState(DEFAULT_API_URL);
    const [pendingEmail, setPendingEmail] = useState('');
    const [pendingToken, setPendingToken] = useState('');
    const [tokens, setTokens] = useState<StoredTokens | null>(null);
    const tokensRef = useRef<StoredTokens | null>(null);
    tokensRef.current = tokens;
    const sessionEpochRef = useRef(0);
    const [flashNotice, setFlashNotice] = useState('');
    const [flashError, setFlashError] = useState('');
    const [linkIssue, setLinkIssue] = useState<OAuthLinkIssue | null>(null);
    const linkIssueRef = useRef<OAuthLinkIssue | null>(null);
    linkIssueRef.current = linkIssue;
    const [loggingOut, setLoggingOut] = useState(false);
    const [booting, setBooting] = useState(true);

    function applyLinkIssue(issue: OAuthLinkIssue | null)
    {
        linkIssueRef.current = issue;
        setLinkIssue(issue);
        if (issue)
            saveStoredLinkIssue(JSON.stringify(issue));
        else
            clearStoredLinkIssue();
    }

    async function handleTokensRefreshed(next: TokenPair)
    {
        // Empêche un refresh en vol de ressusciter une session juste après Déconnexion
        if (!tokensRef.current)
            return;
        const epoch = sessionEpochRef.current;
        await saveTokens(next);
        if (sessionEpochRef.current !== epoch)
            return;
        tokensRef.current = next;
        setTokens(next);
    }

    function navigate(next: Screen, replace = false, nextUserId: string | null = null)
    {
        setViewedUserId(nextUserId);
        screenRef.current = next;
        setScreen(next);
        syncWebUrl(next, replace, nextUserId);
    }

    function goTo(next: Screen)
    {
        setFlashError('');
        setFlashNotice('');
        setPendingToken('');
        applyLinkIssue(null);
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
        applyLinkIssue(issue);
        navigate('linkAccount');
    }

    function handleLinkedFromIssueScreen(provider: OAuthProvider)
    {
        applyLinkIssue(null);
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

    // Synchro multi-onglets Web : partage les rotations de refreshToken et déconnexions
    useEffect(() =>
    {
        return subscribeWebTokenSync((next) =>
        {
            if (next)
            {
                tokensRef.current = next;
                setTokens(next);
                return;
            }
            sessionEpochRef.current += 1;
            clearInFlightRefresh();
            tokensRef.current = null;
            setTokens(null);
            setPendingEmail('');
            applyLinkIssue(null);
            if (isProtectedScreen(screenRef.current))
                navigate('login', true);
        });
    }, []);

    // Bouton Retour matériel sur Android : évite de quitter brutalement l'application
    useEffect(() =>
    {
        if (Platform.OS !== 'android')
            return undefined;
        const sub = BackHandler.addEventListener('hardwareBackPress', () =>
        {
            const current = screenRef.current;
            if (current === 'userProfile')
            {
                goTo('friends');
                return true;
            }
            if (current === 'linkAccount')
            {
                goTo('profile');
                return true;
            }
            if (current === 'register' || current === 'verify')
            {
                goTo('login');
                return true;
            }
            if (current === 'reset')
            {
                if (tokensRef.current)
                    goTo('profile');
                else
                    goTo('login');
                return true;
            }
            if (current === 'rooms' || current === 'playlists' || current === 'friends' || current === 'profile')
            {
                goTo('home');
                return true;
            }
            return false;
        });
        return () => sub.remove();
    }, []);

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
                const restored = parseStoredLinkIssue(loadStoredLinkIssue());
                if (restored)
                {
                    linkIssueRef.current = restored;
                    setLinkIssue(restored);
                }
                else
                {
                    navigate('profile', true);
                    return;
                }
            }
            setViewedUserId(parseUserProfilePath(window.location.pathname));
            screenRef.current = requested;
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
                {
                    tokensRef.current = savedTokens;
                    setTokens(savedTokens);
                }

                // Liens directs depuis un email (/verify-email?token=... ou /reset-password?token=...)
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
                    sessionEpochRef.current += 1;
                    clearInFlightRefresh();
                    await clearTokens();
                    await clearOAuthPendingState();
                    tokensRef.current = null;
                    setTokens(null);
                    setFlashError(outcome.error ?? 'Ta session a expiré. Reconnecte-toi.');
                    navigate('login', true);
                    return;
                }
                if (outcome?.linkIssue && savedTokens)
                {
                    applyLinkIssue(outcome.linkIssue);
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
                    tokensRef.current = outcome.tokens;
                    setTokens(outcome.tokens);
                    navigate('home', true);
                    return;
                }
                if (outcome?.linkedProvider)
                {
                    applyLinkIssue(null);
                    setFlashNotice(`Compte ${formatProviderLabel(outcome.linkedProvider)} lié avec succès !`);
                    navigate('profile', true);
                    return;
                }

                if (Platform.OS === 'web')
                {
                    const requested = pathToScreen(window.location.pathname);
                    if (isProtectedScreen(requested) && !savedTokens)
                    {
                        navigate('login', true);
                    }
                    else if (isGuestOnlyScreen(requested) && savedTokens)
                    {
                        navigate('profile', true);
                    }
                    else if (requested === 'linkAccount')
                    {
                        const restoredIssue = parseStoredLinkIssue(loadStoredLinkIssue());
                        if (restoredIssue)
                        {
                            linkIssueRef.current = restoredIssue;
                            setLinkIssue(restoredIssue);
                            navigate('linkAccount', true);
                        }
                        else
                        {
                            navigate('profile', true);
                        }
                    }
                    else
                    {
                        navigate(requested, true, parseUserProfilePath(window.location.pathname));
                    }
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

    async function handleChangeApiUrl(rawUrl: string): Promise<void>
    {
        const trimmed = rawUrl.trim().replace(/\/+$/, '');
        let nextUrl = DEFAULT_API_URL;
        if (trimmed)
        {
            if (!isHttpUrl(trimmed))
                throw new Error('URL du serveur invalide (http:// ou https:// requis).');
            nextUrl = trimmed;
        }
        if (nextUrl === apiUrl)
            return;
        // Changement de serveur : purge les tokens locaux pour ne jamais fuiter vers un autre hôte
        sessionEpochRef.current += 1;
        clearInFlightRefresh();
        await clearTokens();
        await clearOAuthPendingState();
        tokensRef.current = null;
        setTokens(null);
        setPendingEmail('');
        applyLinkIssue(null);
        await saveApiUrl(nextUrl);
        setApiUrl(nextUrl);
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
        sessionEpochRef.current += 1;
        clearInFlightRefresh();
        await clearTokens();
        await clearOAuthPendingState();
        tokensRef.current = null;
        setTokens(null);
        applyLinkIssue(null);
    }

    function handleBackFromReset()
    {
        if (tokensRef.current)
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

    async function clearLocalSession(notice = '')
    {
        sessionEpochRef.current += 1;
        clearInFlightRefresh();
        await clearTokens();
        await clearOAuthPendingState();
        tokensRef.current = null;
        setTokens(null);
        setPendingEmail('');
        setPendingToken('');
        applyLinkIssue(null);
        setFlashNotice('');
        setFlashError(notice);
        navigate('login');
    }

    async function handleSessionExpired()
    {
        await clearLocalSession('Ta session a expiré. Reconnecte-toi.');
    }

    async function handleLogout()
    {
        if (loggingOut)
            return;
        setLoggingOut(true);
        const activeTokens = tokensRef.current;
        try
        {
            if (activeTokens)
            {
                try
                {
                    await apiRequest(apiUrl, '/auth/logout', {
                        method: 'POST',
                        accessToken: activeTokens.accessToken,
                        body: { refreshToken: activeTokens.refreshToken },
                    });
                }
                catch
                {
                    // On déconnecte quand même en local
                }
            }
            await clearLocalSession('');
        }
        finally
        {
            setLoggingOut(false);
        }
    }

    async function handleLogoutAll()
    {
        if (loggingOut)
            return;
        setLoggingOut(true);
        const activeTokens = tokensRef.current;
        try
        {
            if (activeTokens)
            {
                try
                {
                    await authRequest(apiUrl, '/auth/logout-all', activeTokens, handleTokensRefreshed, {
                        method: 'POST',
                    });
                }
                catch
                {
                    // On déconnecte quand même en local
                }
            }
            await clearLocalSession('');
        }
        finally
        {
            setLoggingOut(false);
        }
    }

    function renderNavbarActions()
    {
        if (tokens)
        {
            if (isCompact)
            {
                return (
                    <SimpleButton
                        title="Déconnexion"
                        onPress={handleLogout}
                        disabled={loggingOut}
                        variant="outline"
                        compact
                    />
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
                    <SimpleButton
                        title="Déconnexion"
                        onPress={handleLogout}
                        disabled={loggingOut}
                        variant="outline"
                        compact
                    />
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
                <ScrollView
                    key="home"
                    style={styles.pageScroll}
                    contentContainerStyle={styles.pageScrollContent}
                    keyboardShouldPersistTaps="handled"
                >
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
                <ScrollView
                    key="rooms"
                    style={styles.pageScroll}
                    contentContainerStyle={styles.pageScrollContent}
                    keyboardShouldPersistTaps="handled"
                >
                    <WipSection
                        title="Salles & Votes"
                        description="Ici tu pourras rejoindre des événements musicaux publics ou privés et voter en temps réel pour le prochain morceau."
                        onGoHome={() => goTo('home')}
                    />
                </ScrollView>
            );
        }

        if (screen === 'playlists')
        {
            return (
                <ScrollView
                    key="playlists"
                    style={styles.pageScroll}
                    contentContainerStyle={styles.pageScrollContent}
                    keyboardShouldPersistTaps="handled"
                >
                    <WipSection
                        title="Playlists collaboratives"
                        description="Ici tu pourras créer et éditer des playlists à plusieurs en direct avec gestion des permissions."
                        onGoHome={() => goTo('home')}
                    />
                </ScrollView>
            );
        }

        if (screen === 'friends' && tokens)
        {
            return (
                <ScrollView
                    key="friends"
                    style={styles.pageScroll}
                    contentContainerStyle={styles.pageScrollContent}
                    keyboardShouldPersistTaps="handled"
                >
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
                <ScrollView
                    key={`user-${viewedUserId}`}
                    style={styles.pageScroll}
                    contentContainerStyle={styles.pageScrollContent}
                    keyboardShouldPersistTaps="handled"
                >
                    <UserProfileScreen
                        key={viewedUserId}
                        apiUrl={apiUrl}
                        userId={viewedUserId}
                        tokens={tokens}
                        onTokensRefreshed={handleTokensRefreshed}
                        onSessionExpired={handleSessionExpired}
                        onBack={handleBackFromUserProfile}
                        onGoMyProfile={() => goTo('profile')}
                    />
                </ScrollView>
            );
        }

        if (screen === 'linkAccount' && tokens && linkIssue)
        {
            return (
                <ScrollView
                    key="linkAccount"
                    style={styles.pageScroll}
                    contentContainerStyle={styles.pageScrollContent}
                    keyboardShouldPersistTaps="handled"
                >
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

        // Empêche tout fallthrough vers LoginScreen lorsqu'une session est active
        if (tokens && screen !== 'reset' && screen !== 'verify')
        {
            return (
                <ScrollView
                    key="profile"
                    style={styles.pageScroll}
                    contentContainerStyle={styles.pageScrollContent}
                    keyboardShouldPersistTaps="handled"
                >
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
            <ScrollView
                key={`auth-${screen}`}
                style={styles.authScroll}
                contentContainerStyle={styles.authScrollContent}
                keyboardShouldPersistTaps="handled"
            >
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

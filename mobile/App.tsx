/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   App.tsx                                            :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: adnen <adnen@student.42.fr>                +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/07 06:35:25 by adnen             #+#    #+#             */
/*   Updated: 2026/12/14 05:06:00 by adnen            ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import { Ionicons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
import {
    ActivityIndicator,
    BackHandler,
    KeyboardAvoidingView,
    Platform,
    Pressable,
    ScrollView,
    Text,
    useWindowDimensions,
    View,
} from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import {
    apiRequest,
    authRequest,
    clearInFlightRefresh,
    DEFAULT_API_URL,
    isHttpUrl,
    type TokenPair,
} from './src/api/client';
import { type FriendRequestItem, type PublicProfile, UUID_RE } from './src/api/friends';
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
import { ChibiIcon, type ChibiIconName } from './src/components/ChibiIcon';
import { ConfirmProvider, useConfirm } from './src/components/ConfirmModal';
import { MangaBackdrop } from './src/components/MangaBackdrop';
import { SimpleButton } from './src/components/SimpleButton';
import { ToastProvider, useToast } from './src/components/ToastProvider';
import { UserAvatar } from './src/components/UserAvatar';
import { DevicesScreen } from './src/screens/DevicesScreen';
import { FriendsScreen, type FriendsSubTab } from './src/screens/FriendsScreen';
import { HomeScreen, WipSection } from './src/screens/HomeScreen';
import { LinkAccountScreen } from './src/screens/LinkAccountScreen';
import { LoginScreen } from './src/screens/LoginScreen';
import { PlaylistsScreen } from './src/screens/PlaylistsScreen';
import { ProfileScreen } from './src/screens/ProfileScreen';
import { RegisterScreen } from './src/screens/RegisterScreen';
import { ResetPasswordScreen } from './src/screens/ResetPasswordScreen';
import { UserProfileScreen } from './src/screens/UserProfileScreen';
import { VerifyEmailScreen } from './src/screens/VerifyEmailScreen';
import { COLORS, styles } from './src/styles/styles';

export type Screen =
    | 'home'
    | 'rooms'
    | 'playlists'
    | 'devices'
    | 'friends'
    | 'userProfile'
    | 'login'
    | 'register'
    | 'verify'
    | 'reset'
    | 'profile'
    | 'linkAccount';

interface CurrentUserBadge
{
    username: string;
    displayName: string | null;
    avatarUrl: string | null;
}

const SCREEN_PATHS: Record<Screen, string> = {
    home: '/',
    rooms: '/rooms',
    playlists: '/playlists',
    devices: '/devices',
    friends: '/friends',
    userProfile: '/friends',
    login: '/login',
    register: '/register',
    verify: '/verify-email',
    reset: '/reset-password',
    profile: '/profile',
    linkAccount: '/profile/link',
};

const SCREEN_TITLES: Record<Screen, string> = {
    home: 'Music Room',
    rooms: 'Salles & Votes · Music Room',
    playlists: 'Playlists · Music Room',
    devices: 'Appareils · Music Room',
    friends: 'Amis · Music Room',
    userProfile: 'Profil utilisateur · Music Room',
    login: 'Connexion · Music Room',
    register: 'Inscription · Music Room',
    verify: 'Vérifier email · Music Room',
    reset: 'Mot de passe · Music Room',
    profile: 'Mon profil · Music Room',
    linkAccount: 'Lier un compte · Music Room',
};

const APP_TABS: Array<{
    id: Screen;
    label: string;
    chibi?: ChibiIconName;
    icon: keyof typeof Ionicons.glyphMap;
    activeIcon: keyof typeof Ionicons.glyphMap;
}> = [
    { id: 'home', label: 'Accueil', chibi: 'home', icon: 'home-outline', activeIcon: 'home' },
    { id: 'rooms', label: 'Salles', chibi: 'rooms', icon: 'radio-outline', activeIcon: 'radio' },
    { id: 'playlists', label: 'Playlists', chibi: 'playlists', icon: 'musical-notes-outline', activeIcon: 'musical-notes' },
    { id: 'devices', label: 'Appareils', chibi: 'devices', icon: 'phone-portrait-outline', activeIcon: 'phone-portrait' },
    { id: 'friends', label: 'Amis', chibi: 'friends', icon: 'people-outline', activeIcon: 'people' },
    { id: 'profile', label: 'Profil', icon: 'person-outline', activeIcon: 'person' },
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
    if (clean === '/devices')
        return 'devices';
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
        || target === 'playlists'
        || target === 'devices'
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
    document.title = SCREEN_TITLES[next];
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

function AppShell()
{
    const { showToast } = useToast();
    const { confirm } = useConfirm();
    const insets = useSafeAreaInsets();
    const { width } = useWindowDimensions();
    const isCompact = Platform.OS !== 'web' || width < 720;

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
    const [currentUser, setCurrentUser] = useState<CurrentUserBadge | null>(null);
    const [friendsCount, setFriendsCount] = useState(0);
    const [incomingCount, setIncomingCount] = useState(0);
    const [friendsTabMemory, setFriendsTabMemory] = useState<FriendsSubTab>('friends');
    const [friendsQueryMemory, setFriendsQueryMemory] = useState('');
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
        if (!tokensRef.current)
            return;
        const epoch = sessionEpochRef.current;
        await saveTokens(next);
        if (sessionEpochRef.current !== epoch)
            return;
        tokensRef.current = next;
        setTokens(next);
    }

    async function refreshShellBadges(activeUrl: string, activeTokens: StoredTokens): Promise<void>
    {
        const epoch = sessionEpochRef.current;
        try
        {
            const [me, friends, incoming] = await Promise.all([
                authRequest<CurrentUserBadge>(activeUrl, '/users/me', activeTokens, handleTokensRefreshed),
                authRequest<PublicProfile[]>(activeUrl, '/friends', activeTokens, handleTokensRefreshed),
                authRequest<FriendRequestItem[]>(
                    activeUrl,
                    '/friends/requests/incoming',
                    activeTokens,
                    handleTokensRefreshed,
                ),
            ]);
            if (sessionEpochRef.current !== epoch)
                return;
            setCurrentUser(me);
            setFriendsCount(friends.length);
            setIncomingCount(incoming.length);
        }
        catch
        {
            // Silencieux : les écrans dédiés gèrent leur propre état d'erreur / 401
        }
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
        const msg = `Compte ${formatProviderLabel(provider)} lié avec succès !`;
        showToast(msg, 'success');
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
        if (notice)
            showToast(notice, 'success');
        setFlashNotice('');
        navigate('friends');
    }

    useEffect(() =>
    {
        if (tokens && !booting)
            void refreshShellBadges(apiUrl, tokens);
    }, [tokens !== null, apiUrl, booting]);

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
            setCurrentUser(null);
            setFriendsCount(0);
            setIncomingCount(0);
            setPendingEmail('');
            applyLinkIssue(null);
            if (isProtectedScreen(screenRef.current))
                navigate('login', true);
        });
    }, []);

    // Bouton Retour matériel Android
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
            if (current === 'rooms' || current === 'playlists' || current === 'devices' || current === 'friends' || current === 'profile')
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
            document.title = SCREEN_TITLES[requested];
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
                    showToast('Connexion réussie !', 'success');
                    navigate('home', true);
                    return;
                }
                if (outcome?.linkedProvider)
                {
                    applyLinkIssue(null);
                    showToast(`Compte ${formatProviderLabel(outcome.linkedProvider)} lié avec succès !`, 'success');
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
        sessionEpochRef.current += 1;
        clearInFlightRefresh();
        await clearTokens();
        await clearOAuthPendingState();
        tokensRef.current = null;
        setTokens(null);
        setCurrentUser(null);
        setFriendsCount(0);
        setIncomingCount(0);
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
        setCurrentUser(null);
        setFriendsCount(0);
        setIncomingCount(0);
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
        showToast('Bon retour sur Music Room !', 'success');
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
        setCurrentUser(null);
        setFriendsCount(0);
        setIncomingCount(0);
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

    async function performLogout()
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
            showToast('Tu as été déconnecté.', 'info');
        }
        finally
        {
            setLoggingOut(false);
        }
    }

    async function handleConfirmLogout()
    {
        const ok = await confirm({
            title: 'Te déconnecter ?',
            message: 'Tu pourras te reconnecter à tout moment avec ton compte.',
            confirmLabel: 'Déconnexion',
            destructive: true,
        });
        if (!ok)
            return;
        await performLogout();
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
            showToast('Toutes tes sessions ont été déconnectées.', 'info');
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
                return null;
            const desktopTabs = APP_TABS.filter((tab) => tab.id !== 'profile');
            const profileActive = screen === 'profile' || screen === 'linkAccount';
            let chipBg = COLORS.surfaceSubtle;
            let chipBorder = COLORS.border;
            let chipText = COLORS.text;
            let fallbackIcon: keyof typeof Ionicons.glyphMap = 'person-outline';
            let chipLabel = 'Profil';
            if (currentUser)
                chipLabel = `@${currentUser.username}`;
            if (profileActive)
            {
                chipBg = COLORS.accentSoft;
                chipBorder = COLORS.accent;
                chipText = COLORS.accent;
                fallbackIcon = 'person';
            }
            return (
                <View style={styles.navActions}>
                    {desktopTabs.map((tab) =>
                    {
                        const active = screen === tab.id
                            || (tab.id === 'friends' && screen === 'userProfile');
                        let pillBg = 'transparent';
                        let pillText = COLORS.textSecondary;
                        let iconName = tab.icon;
                        if (active)
                        {
                            pillBg = COLORS.accentSoft;
                            pillText = COLORS.accent;
                            iconName = tab.activeIcon;
                        }
                        return (
                            <Pressable
                                key={tab.id}
                                onPress={() => goTo(tab.id)}
                                accessibilityRole="tab"
                                accessibilityState={{ selected: active }}
                                style={({ pressed }) =>
                                {
                                    let opacity = 1;
                                    if (pressed)
                                        opacity = 0.78;
                                    return [
                                        styles.navPill,
                                        { backgroundColor: pillBg, opacity },
                                    ];
                                }}
                            >
                                {tab.chibi && <ChibiIcon name={tab.chibi} variant="navbar" active={active} />}
                                {!tab.chibi && <Ionicons name={iconName} size={16} color={pillText} />}
                                <Text style={[styles.navPillText, { color: pillText }]}>
                                    {tab.label}
                                </Text>
                                {tab.id === 'friends' && incomingCount > 0 && (
                                    <View style={styles.navBadge}>
                                        <Text style={styles.navBadgeText}>{incomingCount}</Text>
                                    </View>
                                )}
                            </Pressable>
                        );
                    })}

                    <View style={styles.navDivider} />

                    <Pressable
                        onPress={() => goTo('profile')}
                        accessibilityRole="tab"
                        accessibilityLabel="Mon profil"
                        accessibilityState={{ selected: profileActive }}
                        style={({ pressed }) =>
                        {
                            let opacity = 1;
                            if (pressed)
                                opacity = 0.78;
                            return [
                                styles.userChip,
                                {
                                    backgroundColor: chipBg,
                                    borderColor: chipBorder,
                                    opacity,
                                },
                            ];
                        }}
                    >
                        {currentUser && (
                            <UserAvatar
                                username={currentUser.username}
                                displayName={currentUser.displayName}
                                avatarUrl={currentUser.avatarUrl}
                                size="xs"
                            />
                        )}
                        {!currentUser && (
                            <Ionicons name={fallbackIcon} size={16} color={chipText} />
                        )}
                        <Text style={[styles.userChipText, { color: chipText }]} numberOfLines={1}>
                            {chipLabel}
                        </Text>
                    </Pressable>

                    <SimpleButton
                        title="Quitter"
                        icon="log-out-outline"
                        onPress={handleConfirmLogout}
                        disabled={loggingOut}
                        variant="outline"
                        compact
                    />
                </View>
            );
        }

        return (
            <View style={styles.navActions}>
                <SimpleButton
                    title="Connexion"
                    onPress={() => goTo('login')}
                    variant="ghost"
                    compact
                />
                <SimpleButton title="S'inscrire" onPress={() => goTo('register')} compact />
            </View>
        );
    }

    function renderBottomTabs()
    {
        if (!tokens || !isCompact)
            return null;

        let bottomPad = 10;
        if (insets.bottom > bottomPad)
            bottomPad = insets.bottom;

        return (
            <View style={[styles.tabBar, { paddingBottom: bottomPad }]}>
                {APP_TABS.map((tab) =>
                {
                    const active = screen === tab.id
                        || (tab.id === 'profile' && screen === 'linkAccount')
                        || (tab.id === 'friends' && screen === 'userProfile');
                    let color = COLORS.textMuted;
                    let iconName = tab.icon;
                    let bg = 'transparent';
                    if (active)
                    {
                        color = COLORS.accent;
                        iconName = tab.activeIcon;
                        bg = COLORS.accentSoft;
                    }
                    return (
                        <Pressable
                            key={tab.id}
                            style={[styles.tabItem, { backgroundColor: bg }]}
                            onPress={() => goTo(tab.id)}
                            accessibilityRole="tab"
                            accessibilityLabel={tab.label}
                            accessibilityState={{ selected: active }}
                        >
                            {tab.chibi && <ChibiIcon name={tab.chibi} variant="tabBar" active={active} />}
                            {!tab.chibi && tab.id === 'profile' && currentUser && (
                                <UserAvatar
                                    username={currentUser.username}
                                    displayName={currentUser.displayName}
                                    avatarUrl={currentUser.avatarUrl}
                                    size="xs"
                                />
                            )}
                            {!tab.chibi && (tab.id !== 'profile' || !currentUser) && (
                                <Ionicons name={iconName} size={22} color={color} />
                            )}
                            <Text style={[styles.tabLabel, { color }]} numberOfLines={1}>
                                {tab.label}
                            </Text>
                            {tab.id === 'friends' && incomingCount > 0 && (
                                <View style={styles.tabBadge}>
                                    <Text style={styles.tabBadgeText}>{incomingCount}</Text>
                                </View>
                            )}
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
                    <ActivityIndicator size="large" color={COLORS.accent} />
                    <Text style={styles.footerText}>Chargement de Music Room...</Text>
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
                        currentUser={currentUser}
                        friendsCount={friendsCount}
                        incomingCount={incomingCount}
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
                        chibi="rooms"
                        icon="radio-outline"
                        badge="Prochaine étape · Temps réel"
                        title="Salles & Votes en direct"
                        description="Rejoins bientôt des événements musicaux publics ou privés, ajoute tes morceaux et vote en live pour faire monter le prochain son."
                        onGoHome={() => goTo('home')}
                    />
                </ScrollView>
            );
        }

        if (screen === 'playlists' && tokens)
        {
            return (
                <PlaylistsScreen
                    key="playlists"
                    apiUrl={apiUrl}
                    tokens={tokens}
                    onTokensRefreshed={handleTokensRefreshed}
                    onSessionExpired={handleSessionExpired}
                />
            );
        }

        if (screen === 'devices' && tokens)
        {
            return (
                <DevicesScreen
                    key="devices"
                    apiUrl={apiUrl}
                    tokens={tokens}
                    onTokensRefreshed={handleTokensRefreshed}
                    onSessionExpired={handleSessionExpired}
                />
            );
        }

        if (screen === 'friends' && tokens)
        {
            return (
                <FriendsScreen
                    apiUrl={apiUrl}
                    tokens={tokens}
                    initialNotice={flashNotice}
                    activeTab={friendsTabMemory}
                    searchQuery={friendsQueryMemory}
                    onChangeTab={setFriendsTabMemory}
                    onChangeSearchQuery={setFriendsQueryMemory}
                    onCountsChange={(friendsLen, incomingLen) =>
                    {
                        setFriendsCount(friendsLen);
                        setIncomingCount(incomingLen);
                    }}
                    onTokensRefreshed={handleTokensRefreshed}
                    onSessionExpired={handleSessionExpired}
                    onViewUser={handleViewUser}
                />
            );
        }

        if (screen === 'userProfile' && tokens && viewedUserId)
        {
            return (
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
                        onSwitchAccount={performLogout}
                        onBackToProfile={() => goTo('profile')}
                    />
                </ScrollView>
            );
        }

        if (tokens && screen !== 'reset' && screen !== 'verify')
        {
            return (
                <ProfileScreen
                    apiUrl={apiUrl}
                    tokens={tokens}
                    initialNotice={flashNotice}
                    initialError={flashError}
                    onProfileUpdated={(updated) => setCurrentUser(updated)}
                    onTokensRefreshed={handleTokensRefreshed}
                    onLogout={handleConfirmLogout}
                    onLogoutAll={handleLogoutAll}
                    onSessionExpired={handleSessionExpired}
                    onGoReset={handleOpenReset}
                    onLinkIssue={handleLinkIssue}
                />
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

    let kbBehavior: 'padding' | undefined;
    if (Platform.OS === 'ios')
        kbBehavior = 'padding';

    return (
        <MangaBackdrop>
            <View style={styles.shell}>
                <View style={[styles.navbar, { paddingTop: insets.top }]}>
                    <View style={styles.navbarInner}>
                        <Pressable
                            style={styles.brand}
                            onPress={() => goTo('home')}
                            accessibilityRole="button"
                            accessibilityLabel="Accueil Music Room"
                        >
                            <View style={styles.brandBadge}>
                                <Ionicons name="musical-notes" size={18} color="#FFFFFF" />
                            </View>
                            <Text style={styles.brandName}>Music Room</Text>
                        </Pressable>
                        {renderNavbarActions()}
                    </View>
                </View>

                <KeyboardAvoidingView style={styles.shell} behavior={kbBehavior}>
                    {renderBody()}
                </KeyboardAvoidingView>

                {renderBottomTabs()}
                <StatusBar style="light" />
            </View>
        </MangaBackdrop>
    );
}

export default function App()
{
    return (
        <SafeAreaProvider>
            <ToastProvider>
                <ConfirmProvider>
                    <AppShell />
                </ConfirmProvider>
            </ToastProvider>
        </SafeAreaProvider>
    );
}

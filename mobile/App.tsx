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
import { handleWebOAuthCallback } from './src/api/oauth';
import {
    clearTokens,
    loadApiUrl,
    loadTokens,
    saveApiUrl,
    saveTokens,
    type StoredTokens,
} from './src/api/storage';
import { SimpleButton } from './src/components/SimpleButton';
import { HomeScreen, WipSection } from './src/screens/HomeScreen';
import { LoginScreen } from './src/screens/LoginScreen';
import { ProfileScreen } from './src/screens/ProfileScreen';
import { RegisterScreen } from './src/screens/RegisterScreen';
import { ResetPasswordScreen } from './src/screens/ResetPasswordScreen';
import { VerifyEmailScreen } from './src/screens/VerifyEmailScreen';
import { styles } from './src/styles/styles';

export type Screen =
    | 'home'
    | 'rooms'
    | 'playlists'
    | 'friends'
    | 'login'
    | 'register'
    | 'verify'
    | 'reset'
    | 'profile';

const SCREEN_PATHS: Record<Screen, string> = {
    home: '/',
    rooms: '/rooms',
    playlists: '/playlists',
    friends: '/friends',
    login: '/login',
    register: '/register',
    verify: '/verify-email',
    reset: '/reset-password',
    profile: '/profile',
};

const APP_TABS: Array<{ id: Screen; label: string; icon: string }> = [
    { id: 'home', label: 'Accueil', icon: '♪' },
    { id: 'rooms', label: 'Salles', icon: '★' },
    { id: 'playlists', label: 'Playlists', icon: '≡' },
    { id: 'friends', label: 'Amis', icon: '☺' },
    { id: 'profile', label: 'Profil', icon: '●' },
];

function pathToScreen(pathname: string): Screen
{
    const clean = pathname.replace(/\/+$/, '') || '/';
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
    if (clean === '/profile')
        return 'profile';
    return 'home';
}

function syncWebUrl(next: Screen, replace = false): void
{
    if (Platform.OS !== 'web')
        return;
    const target = SCREEN_PATHS[next];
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
    const [apiUrl, setApiUrl] = useState(DEFAULT_API_URL);
    const [pendingEmail, setPendingEmail] = useState('');
    const [pendingToken, setPendingToken] = useState('');
    const [tokens, setTokens] = useState<StoredTokens | null>(null);
    const tokensRef = useRef<StoredTokens | null>(null);
    tokensRef.current = tokens;
    const [flashNotice, setFlashNotice] = useState('');
    const [flashError, setFlashError] = useState('');
    const [booting, setBooting] = useState(true);

    async function handleTokensRefreshed(next: TokenPair)
    {
        await saveTokens(next);
        setTokens(next);
    }

    function navigate(next: Screen, replace = false)
    {
        setScreen(next);
        syncWebUrl(next, replace);
    }

    function goTo(next: Screen)
    {
        setFlashError('');
        setFlashNotice('');
        setPendingToken('');
        navigate(next);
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
            if (requested === 'profile' && !tokensRef.current)
            {
                navigate('login', true);
                return;
            }
            setScreen(requested);
        }
        window.addEventListener('popstate', handlePopState);
        return () => window.removeEventListener('popstate', handlePopState);
    }, []);

    useEffect(() =>
    {
        async function restoreSession()
        {
            try
            {
                const activeUrl = (await loadApiUrl()) ?? DEFAULT_API_URL;
                setApiUrl(activeUrl);
                const savedTokens = await loadTokens();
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
                    setFlashNotice(`Compte ${outcome.linkedProvider} lié avec succès !`);
                    navigate('profile', true);
                    return;
                }

                if (Platform.OS === 'web')
                {
                    const requested = pathToScreen(window.location.pathname);
                    if (requested === 'profile' && !savedTokens)
                        navigate('login', true);
                    else
                        navigate(requested, true);
                }
            }
            catch (err)
            {
                if (err instanceof Error)
                    setFlashError(err.message);
                else
                    setFlashError('Erreur lors du chargement de la session.');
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
        setTokens(nextTokens);
        goTo('home');
    }

    async function handleSessionExpired()
    {
        await clearTokens();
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
                    {APP_TABS.map((tab) => (
                        <Pressable key={tab.id} onPress={() => goTo(tab.id)}>
                            <Text style={[styles.navLink, screen === tab.id && styles.navLinkActive]}>
                                {tab.label}
                            </Text>
                        </Pressable>
                    ))}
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
                    const active = screen === tab.id;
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

        if (screen === 'friends')
        {
            return (
                <ScrollView style={styles.pageScroll} contentContainerStyle={styles.pageScrollContent}>
                    <WipSection
                        title="Amis & Délégation (V.1 / V.2.2)"
                        description="Ici tu pourras ajouter des amis, voir leurs profils filtrés selon votre relation et déléguer le contrôle musical."
                        onGoHome={() => goTo('home')}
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

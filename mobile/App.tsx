/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   App.tsx                                            :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: adnen <adnen@student.42.fr>                +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/07 06:35:25 by adnen             #+#    #+#             */
/*   Updated: 2026/12/08 03:45:00 by adnen            ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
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
import { HomeScreen } from './src/screens/HomeScreen';
import { LoginScreen } from './src/screens/LoginScreen';
import { ProfileScreen } from './src/screens/ProfileScreen';
import { RegisterScreen } from './src/screens/RegisterScreen';
import { ResetPasswordScreen } from './src/screens/ResetPasswordScreen';
import { VerifyEmailScreen } from './src/screens/VerifyEmailScreen';
import { styles } from './src/styles/styles';

export type Screen = 'home' | 'login' | 'register' | 'verify' | 'reset' | 'profile';

export default function App()
{
    const [screen, setScreen] = useState<Screen>('home');
    const [apiUrl, setApiUrl] = useState(DEFAULT_API_URL);
    const [pendingEmail, setPendingEmail] = useState('');
    const [tokens, setTokens] = useState<StoredTokens | null>(null);
    const [flashNotice, setFlashNotice] = useState('');
    const [flashError, setFlashError] = useState('');
    const [booting, setBooting] = useState(true);

    async function handleTokensRefreshed(next: TokenPair)
    {
        await saveTokens(next);
        setTokens(next);
    }

    useEffect(() =>
    {
        async function restoreSession()
        {
            const activeUrl = (await loadApiUrl()) ?? DEFAULT_API_URL;
            setApiUrl(activeUrl);
            const savedTokens = await loadTokens();
            if (savedTokens)
                setTokens(savedTokens);

            try
            {
                const outcome = await handleWebOAuthCallback(
                    activeUrl,
                    savedTokens,
                    handleTokensRefreshed,
                );
                if (outcome?.error)
                {
                    setFlashError(outcome.error);
                    if (!savedTokens)
                        setScreen('login');
                    else
                        setScreen('profile');
                }
                if (outcome?.tokens)
                {
                    await saveTokens(outcome.tokens);
                    setTokens(outcome.tokens);
                    setScreen('home');
                }
                if (outcome?.linkedProvider)
                {
                    setFlashNotice(`Compte ${outcome.linkedProvider} lié avec succès !`);
                    setScreen('profile');
                }
            }
            catch (err)
            {
                if (err instanceof Error)
                    setFlashError(err.message);
                else
                    setFlashError('Erreur lors du retour OAuth.');
            }
            finally
            {
                setBooting(false);
            }
        }
        void restoreSession();
    }, []);

    function goTo(next: Screen)
    {
        setFlashError('');
        setFlashNotice('');
        setScreen(next);
    }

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

    function handleBrandPress()
    {
        goTo('home');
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
            return (
                <View style={styles.navActions}>
                    <Pressable onPress={() => goTo('home')}>
                        <Text style={[styles.navLink, screen === 'home' && styles.navLinkActive]}>
                            Accueil
                        </Text>
                    </Pressable>
                    <Pressable onPress={() => goTo('profile')}>
                        <Text style={[styles.navLink, screen === 'profile' && styles.navLinkActive]}>
                            Mon profil
                        </Text>
                    </Pressable>
                    <SimpleButton title="Déconnexion" onPress={handleLogout} variant="outline" compact />
                </View>
            );
        }

        return (
            <View style={styles.navActions}>
                <Pressable onPress={() => goTo('home')}>
                    <Text style={[styles.navLink, screen === 'home' && styles.navLinkActive]}>
                        Accueil
                    </Text>
                </Pressable>
                <Pressable onPress={() => goTo('login')}>
                    <Text style={[styles.navLink, screen === 'login' && styles.navLinkActive]}>
                        Connexion
                    </Text>
                </Pressable>
                <SimpleButton title="S'inscrire" onPress={() => goTo('register')} compact />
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
                onGoVerify={() => goTo('verify')}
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
                    <Pressable style={styles.brand} onPress={handleBrandPress}>
                        <View style={styles.brandBadge}>
                            <Text style={styles.brandIcon}>♪</Text>
                        </View>
                        <Text style={styles.brandName}>Music Room</Text>
                    </Pressable>
                    {renderNavbarActions()}
                </View>
            </View>
            {renderBody()}
            <StatusBar style="dark" />
        </View>
    );
}

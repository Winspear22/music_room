/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   LoginScreen.tsx                                    :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: adnen <adnen@student.42.fr>                +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/08 03:13:04 by adnen             #+#    #+#             */
/*   Updated: 2026/12/08 04:12:00 by adnen            ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { ApiError, apiRequest } from '../api/client';
import { type OAuthProvider, startOAuthLogin } from '../api/oauth';
import { type StoredTokens } from '../api/storage';
import { AlertBanner } from '../components/AlertBanner';
import { Field } from '../components/Field';
import { SimpleButton } from '../components/SimpleButton';
import { styles } from '../styles/styles';

interface LoginResponse
{
    accessToken: string;
    refreshToken: string;
}

interface LoginScreenProps
{
    apiUrl: string;
    initialEmail: string;
    initialError: string;
    onChangeApiUrl: (url: string) => void;
    onLoginSuccess: (tokens: StoredTokens) => void;
    onGoRegister: () => void;
    onGoVerify: (email: string) => void;
    onGoReset: () => void;
}

const PROVIDERS: Array<{ id: OAuthProvider; label: string }> = [
    { id: 'google', label: 'Google' },
    { id: 'facebook', label: 'Facebook' },
    { id: '42', label: 'Intra 42' },
];

export function LoginScreen({
    apiUrl,
    initialEmail,
    initialError,
    onChangeApiUrl,
    onLoginSuccess,
    onGoRegister,
    onGoVerify,
    onGoReset,
}: LoginScreenProps)
{
    const [email, setEmail] = useState(initialEmail);
    const [password, setPassword] = useState('');
    const [showServer, setShowServer] = useState(false);
    const [needsVerify, setNeedsVerify] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(initialError);

    async function handleLogin()
    {
        if (loading)
            return;
        setLoading(true);
        setError('');
        setNeedsVerify(false);
        try
        {
            const data = await apiRequest<LoginResponse>(apiUrl, '/auth/login', {
                method: 'POST',
                body: { email: email.trim().toLowerCase(), password },
            });
            onLoginSuccess({
                accessToken: data.accessToken,
                refreshToken: data.refreshToken,
            });
        }
        catch (err)
        {
            if (err instanceof ApiError && err.status === 403)
                setNeedsVerify(true);
            if (err instanceof Error)
                setError(err.message);
            else
                setError('Connexion impossible');
        }
        finally
        {
            setLoading(false);
        }
    }

    async function handleOAuth(provider: OAuthProvider)
    {
        if (loading)
            return;
        setLoading(true);
        setError('');
        setNeedsVerify(false);
        try
        {
            const tokens = await startOAuthLogin(apiUrl, provider);
            if (tokens)
                onLoginSuccess(tokens);
        }
        catch (err)
        {
            if (err instanceof Error)
                setError(err.message);
            else
                setError(`Connexion ${provider} impossible`);
        }
        finally
        {
            setLoading(false);
        }
    }

    let verifyLabel: string | undefined;
    let verifyAction: (() => void) | undefined;
    if (needsVerify)
    {
        verifyLabel = 'Vérifier mon email →';
        verifyAction = () => onGoVerify(email.trim().toLowerCase());
    }

    let serverBox = null;
    if (showServer)
    {
        serverBox = (
            <View style={styles.serverBox}>
                <Field
                    label="URL du backend (V.5)"
                    value={apiUrl}
                    onChangeText={onChangeApiUrl}
                    autoCapitalize="none"
                    keyboardType="url"
                />
            </View>
        );
    }

    return (
        <View style={styles.authWrap}>
            <View style={styles.card}>
                <Text style={styles.title}>Connexion</Text>
                <Text style={styles.subtitle}>
                    Accède à tes salles musicales et playlists collaboratives.
                </Text>
                <AlertBanner
                    kind="error"
                    message={error}
                    onDismiss={() => setError('')}
                    actionLabel={verifyLabel}
                    onAction={verifyAction}
                />
                <Field
                    label="Adresse email"
                    value={email}
                    onChangeText={setEmail}
                    placeholder="alice@42.fr"
                    autoCapitalize="none"
                    keyboardType="email-address"
                    returnKeyType="next"
                    onSubmitEditing={handleLogin}
                />
                <Field
                    label="Mot de passe"
                    value={password}
                    onChangeText={setPassword}
                    placeholder="••••••••••"
                    autoCapitalize="none"
                    secureTextEntry
                    returnKeyType="go"
                    onSubmitEditing={handleLogin}
                    rightLinkLabel="Mot de passe oublié ?"
                    onRightLinkPress={onGoReset}
                />
                <SimpleButton title="Se connecter" onPress={handleLogin} loading={loading} />

                <View style={styles.dividerRow}>
                    <View style={styles.dividerLine} />
                    <Text style={styles.dividerText}>ou continuer avec</Text>
                    <View style={styles.dividerLine} />
                </View>

                <View style={styles.socialRow}>
                    {PROVIDERS.map((item) => (
                        <Pressable
                            key={item.id}
                            style={styles.socialButton}
                            onPress={() => handleOAuth(item.id)}
                            disabled={loading}
                        >
                            <Text style={styles.socialLabel}>{item.label}</Text>
                        </Pressable>
                    ))}
                </View>

                <View style={styles.cardFooter}>
                    <Text style={styles.footerText}>Pas encore de compte ?</Text>
                    <Pressable onPress={onGoRegister}>
                        <Text style={styles.inlineLink}>S'inscrire</Text>
                    </Pressable>
                </View>
            </View>

            <View style={styles.metaFooter}>
                <Pressable onPress={() => setShowServer(!showServer)}>
                    <Text style={styles.metaLink}>Serveur API</Text>
                </Pressable>
            </View>
            {serverBox}
        </View>
    );
}

/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   LoginScreen.tsx                                    :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: adnen <adnen@student.42.fr>                +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/08 03:13:04 by adnen             #+#    #+#             */
/*   Updated: 2026/12/14 05:06:00 by adnen            ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import { Ionicons } from '@expo/vector-icons';
import { useEffect, useRef, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { ApiError, apiRequest, DEFAULT_API_URL, isValidTokenPair } from '../api/client';
import { formatProviderLabel, type OAuthProvider, startOAuthLogin } from '../api/oauth';
import { type StoredTokens } from '../api/storage';
import { AlertBanner } from '../components/AlertBanner';
import { Field, type FieldInputRef } from '../components/Field';
import { OAuthButton } from '../components/OAuthButton';
import { SimpleButton } from '../components/SimpleButton';
import { useToast } from '../components/ToastProvider';
import { COLORS, styles } from '../styles/styles';

interface LoginScreenProps
{
    apiUrl: string;
    initialEmail: string;
    initialError: string;
    onChangeApiUrl: (url: string) => Promise<void>;
    onLoginSuccess: (tokens: StoredTokens) => void;
    onGoRegister: () => void;
    onGoVerify: (email: string) => void;
    onGoReset: () => void;
}

const PROVIDERS: OAuthProvider[] = ['google', 'facebook', '42'];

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
    const { showToast } = useToast();
    const passwordRef = useRef<FieldInputRef | null>(null);
    const [email, setEmail] = useState(initialEmail);
    const [password, setPassword] = useState('');
    const [showServer, setShowServer] = useState(false);
    const [serverDraft, setServerDraft] = useState(apiUrl);
    const [needsVerify, setNeedsVerify] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(initialError);

    useEffect(() =>
    {
        if (initialEmail)
            setEmail(initialEmail);
    }, [initialEmail]);

    useEffect(() =>
    {
        setError(initialError);
    }, [initialError]);

    useEffect(() =>
    {
        setServerDraft(apiUrl);
    }, [apiUrl]);

    async function handleLogin()
    {
        if (loading)
            return;
        const cleanEmail = email.trim().toLowerCase();
        if (!cleanEmail || !password)
        {
            setError('Entre ton adresse email et ton mot de passe.');
            return;
        }
        setLoading(true);
        setError('');
        setNeedsVerify(false);
        try
        {
            const data = await apiRequest<unknown>(apiUrl, '/auth/login', {
                method: 'POST',
                body: { email: cleanEmail, password },
            });
            if (!isValidTokenPair(data))
                throw new Error('Réponse de connexion invalide. Vérifie l\'adresse du serveur.');
            onLoginSuccess({
                accessToken: data.accessToken,
                refreshToken: data.refreshToken,
            });
        }
        catch (err)
        {
            if (err instanceof ApiError && err.status === 403 && err.message.toLowerCase().includes('verif'))
                setNeedsVerify(true);
            if (err instanceof Error)
                setError(err.message);
            else
                setError('Connexion impossible.');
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
                setError(`Connexion ${formatProviderLabel(provider)} impossible.`);
        }
        finally
        {
            setLoading(false);
        }
    }

    async function handleApplyServer()
    {
        setError('');
        try
        {
            await onChangeApiUrl(serverDraft);
            showToast('Adresse du serveur enregistrée.', 'success');
        }
        catch (err)
        {
            if (err instanceof Error)
                setError(err.message);
            else
                setError('Adresse du serveur invalide.');
        }
    }

    async function handleResetServer()
    {
        setError('');
        setServerDraft(DEFAULT_API_URL);
        await onChangeApiUrl(DEFAULT_API_URL);
        showToast('Serveur par défaut restauré.', 'info');
    }

    let verifyLabel: string | undefined;
    let verifyAction: (() => void) | undefined;
    if (needsVerify)
    {
        verifyLabel = 'Vérifier mon email →';
        verifyAction = () => onGoVerify(email.trim().toLowerCase());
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
                    autoComplete="email"
                    textContentType="emailAddress"
                    returnKeyType="next"
                    onSubmitEditing={() => passwordRef.current?.focus()}
                />
                <Field
                    inputRef={passwordRef}
                    label="Mot de passe"
                    value={password}
                    onChangeText={setPassword}
                    placeholder="••••••••••"
                    autoCapitalize="none"
                    autoComplete="current-password"
                    textContentType="password"
                    secureTextEntry
                    returnKeyType="go"
                    onSubmitEditing={handleLogin}
                    rightLinkLabel="Mot de passe oublié ?"
                    onRightLinkPress={onGoReset}
                />

                <SimpleButton
                    title="Se connecter"
                    icon="log-in-outline"
                    onPress={handleLogin}
                    loading={loading}
                />

                <View style={styles.dividerRow}>
                    <View style={styles.dividerLine} />
                    <Text style={styles.dividerText}>ou continuer avec</Text>
                    <View style={styles.dividerLine} />
                </View>

                <View style={styles.socialRow}>
                    {PROVIDERS.map((provider) => (
                        <OAuthButton
                            key={provider}
                            provider={provider}
                            onPress={() => handleOAuth(provider)}
                            disabled={loading}
                        />
                    ))}
                </View>

                <View style={styles.cardFooter}>
                    <Text style={styles.footerText}>Pas encore de compte ?</Text>
                    <Pressable onPress={onGoRegister} hitSlop={8} accessibilityRole="link">
                        <Text style={styles.inlineLink}>S'inscrire</Text>
                    </Pressable>
                </View>
            </View>

            <View style={styles.metaFooter}>
                <Pressable
                    onPress={() => setShowServer(!showServer)}
                    hitSlop={8}
                    accessibilityRole="button"
                    style={styles.navPill}
                >
                    <Ionicons name="server-outline" size={14} color={COLORS.textMuted} />
                    <Text style={[styles.metaLink, { paddingVertical: 0 }]}>Serveur API</Text>
                </Pressable>
            </View>

            {showServer && (
                <View style={styles.serverBox}>
                    <Field
                        label="Adresse du serveur API"
                        value={serverDraft}
                        onChangeText={setServerDraft}
                        placeholder={DEFAULT_API_URL}
                        autoCapitalize="none"
                        keyboardType="url"
                        returnKeyType="done"
                        onSubmitEditing={handleApplyServer}
                    />
                    <View style={styles.actionsWrap}>
                        <SimpleButton title="Appliquer" onPress={handleApplyServer} compact />
                        <SimpleButton
                            title="Par défaut"
                            onPress={handleResetServer}
                            variant="outline"
                            compact
                        />
                    </View>
                </View>
            )}
        </View>
    );
}

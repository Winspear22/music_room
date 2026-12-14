/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   RegisterScreen.tsx                                 :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: adnen <adnen@student.42.fr>                +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/08 03:02:34 by adnen             #+#    #+#             */
/*   Updated: 2026/12/14 05:06:00 by adnen            ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import { useRef, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { apiRequest } from '../api/client';
import { formatProviderLabel, type OAuthProvider, startOAuthLogin } from '../api/oauth';
import { type StoredTokens } from '../api/storage';
import { AlertBanner } from '../components/AlertBanner';
import { Field, type FieldInputRef } from '../components/Field';
import { OAuthButton } from '../components/OAuthButton';
import { PasswordStrength } from '../components/PasswordStrength';
import { SimpleButton } from '../components/SimpleButton';
import { styles } from '../styles/styles';

interface RegisterScreenProps
{
    apiUrl: string;
    onRegistered: (email: string) => void;
    onLoginSuccess: (tokens: StoredTokens) => void;
    onBackToLogin: () => void;
}

const PROVIDERS: OAuthProvider[] = ['google', 'facebook', '42'];

export function RegisterScreen({
    apiUrl,
    onRegistered,
    onLoginSuccess,
    onBackToLogin,
}: RegisterScreenProps)
{
    const usernameRef = useRef<FieldInputRef | null>(null);
    const passwordRef = useRef<FieldInputRef | null>(null);
    const [email, setEmail] = useState('');
    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');

    async function handleRegister()
    {
        if (loading)
            return;
        const cleanEmail = email.trim().toLowerCase();
        const cleanUsername = username.trim();
        if (!cleanEmail || !cleanUsername || !password)
        {
            setError('Remplis tous les champs pour créer ton compte.');
            return;
        }
        setLoading(true);
        setError('');
        try
        {
            await apiRequest(apiUrl, '/auth/register', {
                method: 'POST',
                body: { email: cleanEmail, username: cleanUsername, password },
            });
            onRegistered(cleanEmail);
        }
        catch (err)
        {
            if (err instanceof Error)
                setError(err.message);
            else
                setError('Erreur lors de l\'inscription.');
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
                setError(`Inscription ${formatProviderLabel(provider)} impossible.`);
        }
        finally
        {
            setLoading(false);
        }
    }

    return (
        <View style={styles.card}>
            <Text style={styles.title}>Créer un compte</Text>
            <Text style={styles.subtitle}>
                Rejoins Music Room pour voter et éditer des playlists en direct.
            </Text>

            <AlertBanner kind="error" message={error} onDismiss={() => setError('')} />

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
                onSubmitEditing={() => usernameRef.current?.focus()}
            />
            <Field
                inputRef={usernameRef}
                label="Pseudo"
                value={username}
                onChangeText={setUsername}
                placeholder="alice_music"
                helperText="3 à 30 caractères (lettres, chiffres, underscore)."
                autoCapitalize="none"
                autoComplete="username"
                textContentType="username"
                returnKeyType="next"
                onSubmitEditing={() => passwordRef.current?.focus()}
            />
            <Field
                inputRef={passwordRef}
                label="Mot de passe"
                value={password}
                onChangeText={setPassword}
                placeholder="Choisis un mot de passe solide"
                autoCapitalize="none"
                autoComplete="new-password"
                textContentType="newPassword"
                secureTextEntry
                returnKeyType="go"
                onSubmitEditing={handleRegister}
            />
            <PasswordStrength password={password} />

            <SimpleButton
                title="Créer mon compte"
                icon="person-add-outline"
                onPress={handleRegister}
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
                <Text style={styles.footerText}>Déjà inscrit ?</Text>
                <Pressable onPress={onBackToLogin} hitSlop={8} accessibilityRole="link">
                    <Text style={styles.inlineLink}>Se connecter</Text>
                </Pressable>
            </View>
        </View>
    );
}

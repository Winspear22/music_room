/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   RegisterScreen.tsx                                 :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: adnen <adnen@student.42.fr>                +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/08 03:02:34 by adnen             #+#    #+#             */
/*   Updated: 2026/12/08 04:12:00 by adnen            ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import { useRef, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { apiRequest } from '../api/client';
import { formatProviderLabel, type OAuthProvider, startOAuthLogin } from '../api/oauth';
import { type StoredTokens } from '../api/storage';
import { AlertBanner } from '../components/AlertBanner';
import { Field, type FieldInputRef } from '../components/Field';
import { SimpleButton } from '../components/SimpleButton';
import { styles } from '../styles/styles';

interface RegisterScreenProps
{
    apiUrl: string;
    onRegistered: (email: string) => void;
    onLoginSuccess: (tokens: StoredTokens) => void;
    onBackToLogin: () => void;
}

const PROVIDERS: Array<{ id: OAuthProvider; label: string }> = [
    { id: 'google', label: 'Google' },
    { id: 'facebook', label: 'Facebook' },
    { id: '42', label: 'Intra 42' },
];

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
                returnKeyType="next"
                onSubmitEditing={() => usernameRef.current?.focus()}
            />
            <Field
                inputRef={usernameRef}
                label="Pseudo"
                value={username}
                onChangeText={setUsername}
                placeholder="alice_music (3-30 caractères)"
                autoCapitalize="none"
                returnKeyType="next"
                onSubmitEditing={() => passwordRef.current?.focus()}
            />
            <Field
                inputRef={passwordRef}
                label="Mot de passe"
                value={password}
                onChangeText={setPassword}
                placeholder="10+ car., Maj, min, chiffre, spécial"
                autoCapitalize="none"
                secureTextEntry
                returnKeyType="go"
                onSubmitEditing={handleRegister}
            />
            <SimpleButton title="Créer mon compte" onPress={handleRegister} loading={loading} />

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
                <Text style={styles.footerText}>Déjà inscrit ?</Text>
                <Pressable onPress={onBackToLogin}>
                    <Text style={styles.inlineLink}>Se connecter</Text>
                </Pressable>
            </View>
        </View>
    );
}

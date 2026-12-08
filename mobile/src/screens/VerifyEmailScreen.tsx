/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   VerifyEmailScreen.tsx                              :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: adnen <adnen@student.42.fr>                +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/08 03:03:00 by adnen             #+#    #+#             */
/*   Updated: 2026/12/08 04:12:00 by adnen            ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import { useEffect, useRef, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { apiRequest, extractQueryToken } from '../api/client';
import { AlertBanner } from '../components/AlertBanner';
import { Field } from '../components/Field';
import { SimpleButton } from '../components/SimpleButton';
import { styles } from '../styles/styles';

interface VerifyEmailScreenProps
{
    apiUrl: string;
    initialEmail: string;
    initialToken: string;
    onBackToLogin: () => void;
}

export function VerifyEmailScreen({
    apiUrl,
    initialEmail,
    initialToken,
    onBackToLogin,
}: VerifyEmailScreenProps)
{
    const didAutoVerify = useRef(false);
    const [token, setToken] = useState(initialToken);
    const [email, setEmail] = useState(initialEmail);
    const [showResend, setShowResend] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');

    async function verifyWithToken(rawToken: string)
    {
        setLoading(true);
        setError('');
        setSuccess('');
        try
        {
            const res = await apiRequest<{ message: string }>(apiUrl, '/auth/verify-email', {
                method: 'POST',
                body: { token: extractQueryToken(rawToken) },
            });
            setToken('');
            setSuccess(res.message);
        }
        catch (err)
        {
            if (err instanceof Error)
                setError(err.message);
            else
                setError('Token invalide ou expiré');
        }
        finally
        {
            setLoading(false);
        }
    }

    // Clic direct depuis le mail Mailpit (?token=...) -> 1 seule validation auto (safe en StrictMode)
    useEffect(() =>
    {
        if (initialToken !== '' && !didAutoVerify.current)
        {
            didAutoVerify.current = true;
            void verifyWithToken(initialToken);
        }
    }, []);

    async function handleVerify()
    {
        if (loading)
            return;
        await verifyWithToken(token);
    }

    async function handleResend()
    {
        if (loading)
            return;
        setLoading(true);
        setError('');
        setSuccess('');
        try
        {
            const res = await apiRequest<{ message: string }>(apiUrl, '/auth/resend-verification', {
                method: 'POST',
                body: { email: email.trim().toLowerCase() },
            });
            setSuccess(res.message);
            setShowResend(false);
        }
        catch (err)
        {
            if (err instanceof Error)
                setError(err.message);
            else
                setError('Impossible de renvoyer le mail');
        }
        finally
        {
            setLoading(false);
        }
    }

    let resendSection = null;
    if (showResend)
    {
        resendSection = (
            <View style={styles.resendWrap}>
                <Field
                    label="Adresse email"
                    value={email}
                    onChangeText={setEmail}
                    placeholder="alice@42.fr"
                    autoCapitalize="none"
                    keyboardType="email-address"
                    returnKeyType="send"
                    onSubmitEditing={handleResend}
                />
                <SimpleButton
                    title="Renvoyer le mail"
                    onPress={handleResend}
                    loading={loading}
                    variant="outline"
                />
            </View>
        );
    }

    return (
        <View style={styles.card}>
            <Text style={styles.title}>Vérifier mon email</Text>
            <Text style={styles.subtitle}>
                Clique sur le bouton dans le mail reçu (Mailpit :8025) ou colle le code ci-dessous.
            </Text>
            <AlertBanner
                kind="success"
                message={success}
                onDismiss={() => setSuccess('')}
                actionLabel="Se connecter →"
                onAction={onBackToLogin}
            />
            <AlertBanner kind="error" message={error} onDismiss={() => setError('')} />
            <Field
                label="Code ou lien de validation"
                value={token}
                onChangeText={setToken}
                placeholder="Colle le lien ou le token du mail"
                autoCapitalize="none"
                returnKeyType="done"
                onSubmitEditing={handleVerify}
            />
            <SimpleButton title="Valider mon email" onPress={handleVerify} loading={loading} />

            {resendSection}

            <View style={styles.cardFooter}>
                <Pressable onPress={() => setShowResend(!showResend)}>
                    <Text style={styles.inlineLink}>Renvoyer le mail</Text>
                </Pressable>
                <Text style={styles.footerText}>·</Text>
                <Pressable onPress={onBackToLogin}>
                    <Text style={styles.inlineLink}>Connexion</Text>
                </Pressable>
            </View>
        </View>
    );
}

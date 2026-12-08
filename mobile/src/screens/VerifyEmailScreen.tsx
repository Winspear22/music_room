/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   VerifyEmailScreen.tsx                              :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: adnen <adnen@student.42.fr>                +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/08 03:03:00 by adnen             #+#    #+#             */
/*   Updated: 2026/12/08 03:45:00 by adnen            ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { apiRequest } from '../api/client';
import { Field } from '../components/Field';
import { SimpleButton } from '../components/SimpleButton';
import { styles } from '../styles/styles';

interface VerifyEmailScreenProps
{
    apiUrl: string;
    initialEmail: string;
    onBackToLogin: () => void;
}

function extractToken(raw: string): string
{
    const trimmed = raw.trim();
    const match = /[?&]token=([^&]+)/.exec(trimmed);
    if (match)
        return decodeURIComponent(match[1]);
    return trimmed;
}

export function VerifyEmailScreen({ apiUrl, initialEmail, onBackToLogin }: VerifyEmailScreenProps)
{
    const [token, setToken] = useState('');
    const [email, setEmail] = useState(initialEmail);
    const [showResend, setShowResend] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');

    async function handleVerify()
    {
        setLoading(true);
        setError('');
        setSuccess('');
        try
        {
            const res = await apiRequest<{ message: string }>(apiUrl, '/auth/verify-email', {
                method: 'POST',
                body: { token: extractToken(token) },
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

    async function handleResend()
    {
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

    let banner = null;
    if (success !== '')
    {
        banner = (
            <View style={styles.alertSuccess}>
                <Text style={styles.alertSuccessText}>{success}</Text>
            </View>
        );
    }
    if (error !== '')
    {
        banner = (
            <View style={styles.alertError}>
                <Text style={styles.alertErrorText}>{error}</Text>
            </View>
        );
    }

    let resendSection = null;
    if (showResend)
    {
        resendSection = (
            <View style={{ marginTop: 18 }}>
                <Field
                    label="Adresse email"
                    value={email}
                    onChangeText={setEmail}
                    placeholder="alice@42.fr"
                    autoCapitalize="none"
                    keyboardType="email-address"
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
                Colle le lien ou le code reçu dans Mailpit (localhost:8025).
            </Text>
            {banner}
            <Field
                label="Code ou lien de validation"
                value={token}
                onChangeText={setToken}
                placeholder="Colle le lien ou le token du mail"
                autoCapitalize="none"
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

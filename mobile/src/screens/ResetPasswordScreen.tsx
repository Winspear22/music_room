/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   ResetPasswordScreen.tsx                            :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: adnen <adnen@student.42.fr>                +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/08 03:39:40 by adnen             #+#    #+#             */
/*   Updated: 2026/12/08 03:45:00 by adnen            ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { apiRequest } from '../api/client';
import { Field } from '../components/Field';
import { SimpleButton } from '../components/SimpleButton';
import { styles } from '../styles/styles';

interface ResetPasswordScreenProps
{
    apiUrl: string;
    initialEmail: string;
    onBack: () => void;
    onResetDone: () => Promise<void>;
}

function extractToken(raw: string): string
{
    const trimmed = raw.trim();
    const match = /[?&]token=([^&]+)/.exec(trimmed);
    if (match)
        return decodeURIComponent(match[1]);
    return trimmed;
}

export function ResetPasswordScreen({
    apiUrl,
    initialEmail,
    onBack,
    onResetDone,
}: ResetPasswordScreenProps)
{
    const [step, setStep] = useState<'request' | 'confirm'>('request');
    const [email, setEmail] = useState(initialEmail);
    const [token, setToken] = useState('');
    const [newPassword, setNewPassword] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');

    async function handleForgot()
    {
        setLoading(true);
        setError('');
        setSuccess('');
        try
        {
            const res = await apiRequest<{ message: string }>(apiUrl, '/auth/forgot-password', {
                method: 'POST',
                body: { email: email.trim().toLowerCase() },
            });
            setSuccess(res.message);
            setStep('confirm');
        }
        catch (err)
        {
            if (err instanceof Error)
                setError(err.message);
            else
                setError('Impossible d envoyer le mail');
        }
        finally
        {
            setLoading(false);
        }
    }

    async function handleReset()
    {
        setLoading(true);
        setError('');
        setSuccess('');
        try
        {
            const res = await apiRequest<{ message: string }>(apiUrl, '/auth/reset-password', {
                method: 'POST',
                body: { token: extractToken(token), newPassword },
            });
            await onResetDone();
            setToken('');
            setNewPassword('');
            setSuccess(res.message);
        }
        catch (err)
        {
            if (err instanceof Error)
                setError(err.message);
            else
                setError('Token invalide ou mot de passe trop faible');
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

    if (step === 'confirm')
    {
        return (
            <View style={styles.card}>
                <Text style={styles.title}>Nouveau mot de passe</Text>
                <Text style={styles.subtitle}>
                    Colle le lien ou le code reçu dans Mailpit (localhost:8025) puis choisis un nouveau mot de passe.
                </Text>
                {banner}
                <Field
                    label="Code ou lien reçu par mail"
                    value={token}
                    onChangeText={setToken}
                    placeholder="Colle le lien ou le token"
                    autoCapitalize="none"
                />
                <Field
                    label="Nouveau mot de passe"
                    value={newPassword}
                    onChangeText={setNewPassword}
                    placeholder="10+ car., Maj, min, chiffre, spécial"
                    autoCapitalize="none"
                    secureTextEntry
                />
                <SimpleButton title="Changer le mot de passe" onPress={handleReset} loading={loading} />
                <View style={styles.cardFooter}>
                    <Pressable onPress={() => setStep('request')}>
                        <Text style={styles.inlineLink}>Renvoyer un mail</Text>
                    </Pressable>
                    <Text style={styles.footerText}>·</Text>
                    <Pressable onPress={onBack}>
                        <Text style={styles.inlineLink}>Retour</Text>
                    </Pressable>
                </View>
            </View>
        );
    }

    return (
        <View style={styles.card}>
            <Text style={styles.title}>Mot de passe oublié</Text>
            <Text style={styles.subtitle}>
                Entre ton email pour recevoir un lien de réinitialisation (valable 15 min).
            </Text>
            {banner}
            <Field
                label="Adresse email"
                value={email}
                onChangeText={setEmail}
                placeholder="alice@42.fr"
                autoCapitalize="none"
                keyboardType="email-address"
            />
            <SimpleButton title="Envoyer le lien" onPress={handleForgot} loading={loading} />
            <View style={styles.cardFooter}>
                <Pressable onPress={() => setStep('confirm')}>
                    <Text style={styles.inlineLink}>J'ai déjà un code</Text>
                </Pressable>
                <Text style={styles.footerText}>·</Text>
                <Pressable onPress={onBack}>
                    <Text style={styles.inlineLink}>Retour</Text>
                </Pressable>
            </View>
        </View>
    );
}

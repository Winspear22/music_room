/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   VerifyEmailScreen.tsx                              :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: adnen <adnen@student.42.fr>                +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/08 03:03:00 by adnen             #+#    #+#             */
/*   Updated: 2026/12/14 05:06:00 by adnen            ###   ########.fr       */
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
    const didAutoVerify = useRef('');
    const [token, setToken] = useState(initialToken);
    const [email, setEmail] = useState(initialEmail);
    const [showResend, setShowResend] = useState(false);
    const [verified, setVerified] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');

    useEffect(() =>
    {
        if (initialEmail)
            setEmail(initialEmail);
    }, [initialEmail]);

    async function verifyWithToken(rawToken: string)
    {
        const extracted = extractQueryToken(rawToken);
        if (!extracted)
        {
            setError('Colle le code ou le lien reçu par email.');
            return;
        }
        setLoading(true);
        setError('');
        setSuccess('');
        try
        {
            const res = await apiRequest<{ message: string }>(apiUrl, '/auth/verify-email', {
                method: 'POST',
                body: { token: extracted },
            });
            setToken('');
            setVerified(true);
            setSuccess(res.message);
        }
        catch (err)
        {
            if (err instanceof Error)
                setError(err.message);
            else
                setError('Code invalide ou expiré.');
        }
        finally
        {
            setLoading(false);
        }
    }

    useEffect(() =>
    {
        if (initialToken !== '' && didAutoVerify.current !== initialToken)
        {
            didAutoVerify.current = initialToken;
            setToken(initialToken);
            void verifyWithToken(initialToken);
        }
    }, [initialToken]);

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
        const cleanEmail = email.trim().toLowerCase();
        if (!cleanEmail)
        {
            setError('Entre ton adresse email pour renvoyer le lien.');
            return;
        }
        setLoading(true);
        setError('');
        setSuccess('');
        setVerified(false);
        try
        {
            const res = await apiRequest<{ message: string }>(apiUrl, '/auth/resend-verification', {
                method: 'POST',
                body: { email: cleanEmail },
            });
            setSuccess(res.message);
            setShowResend(false);
        }
        catch (err)
        {
            if (err instanceof Error)
                setError(err.message);
            else
                setError('Impossible de renvoyer le mail.');
        }
        finally
        {
            setLoading(false);
        }
    }

    let loginActionLabel: string | undefined;
    let loginActionHandler: (() => void) | undefined;
    if (verified)
    {
        loginActionLabel = 'Se connecter →';
        loginActionHandler = onBackToLogin;
    }

    let subtitleText = 'Clique sur le bouton dans le mail reçu ou colle le code ci-dessous.';
    if (email)
        subtitleText = `Un mail de confirmation a été envoyé à ${email}. Clique sur le lien reçu ou colle le code ci-dessous.`;

    return (
        <View style={styles.card}>
            <Text style={styles.title}>Vérifier mon email</Text>
            <Text style={styles.subtitle}>{subtitleText}</Text>

            <AlertBanner
                kind="success"
                message={success}
                onDismiss={() => setSuccess('')}
                actionLabel={loginActionLabel}
                onAction={loginActionHandler}
            />
            <AlertBanner kind="error" message={error} onDismiss={() => setError('')} />

            <Field
                label="Code ou lien de validation"
                value={token}
                onChangeText={setToken}
                placeholder="Colle le lien ou le code reçu"
                autoCapitalize="none"
                returnKeyType="done"
                onSubmitEditing={handleVerify}
            />
            <SimpleButton
                title="Valider mon email"
                icon="checkmark-circle-outline"
                onPress={handleVerify}
                loading={loading}
            />

            {showResend && (
                <View style={styles.resendWrap}>
                    <Field
                        label="Adresse email"
                        value={email}
                        onChangeText={setEmail}
                        placeholder="alice@42.fr"
                        autoCapitalize="none"
                        keyboardType="email-address"
                        autoComplete="email"
                        returnKeyType="send"
                        onSubmitEditing={handleResend}
                    />
                    <SimpleButton
                        title="Renvoyer le mail"
                        icon="mail-outline"
                        onPress={handleResend}
                        loading={loading}
                        variant="outline"
                    />
                </View>
            )}

            <View style={styles.cardFooter}>
                <Pressable onPress={() => setShowResend(!showResend)} hitSlop={8} accessibilityRole="button">
                    <Text style={styles.inlineLink}>Renvoyer le mail</Text>
                </Pressable>
                <Text style={styles.footerText}>·</Text>
                <Pressable onPress={onBackToLogin} hitSlop={8} accessibilityRole="link">
                    <Text style={styles.inlineLink}>Connexion</Text>
                </Pressable>
            </View>
        </View>
    );
}

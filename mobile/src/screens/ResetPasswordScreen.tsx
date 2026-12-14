/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   ResetPasswordScreen.tsx                            :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: adnen <adnen@student.42.fr>                +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/08 03:39:40 by adnen             #+#    #+#             */
/*   Updated: 2026/12/14 05:06:00 by adnen            ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import { useEffect, useRef, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { apiRequest, extractQueryToken } from '../api/client';
import { AlertBanner } from '../components/AlertBanner';
import { Field, type FieldInputRef } from '../components/Field';
import { PasswordStrength } from '../components/PasswordStrength';
import { SimpleButton } from '../components/SimpleButton';
import { styles } from '../styles/styles';

interface ResetPasswordScreenProps
{
    apiUrl: string;
    initialEmail: string;
    initialToken: string;
    onBack: () => void;
    onResetDone: () => Promise<void>;
}

function getInitialStep(initialToken: string): 'request' | 'confirm'
{
    if (initialToken !== '')
        return 'confirm';
    return 'request';
}

export function ResetPasswordScreen({
    apiUrl,
    initialEmail,
    initialToken,
    onBack,
    onResetDone,
}: ResetPasswordScreenProps)
{
    const passwordRef = useRef<FieldInputRef | null>(null);
    const [step, setStep] = useState<'request' | 'confirm'>(getInitialStep(initialToken));
    const [email, setEmail] = useState(initialEmail);
    const [token, setToken] = useState(initialToken);
    const [newPassword, setNewPassword] = useState('');
    const [resetComplete, setResetComplete] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');

    useEffect(() =>
    {
        if (initialEmail)
            setEmail(initialEmail);
    }, [initialEmail]);

    useEffect(() =>
    {
        if (initialToken)
        {
            setToken(initialToken);
            setStep('confirm');
        }
    }, [initialToken]);

    async function handleForgot()
    {
        if (loading)
            return;
        const cleanEmail = email.trim().toLowerCase();
        if (!cleanEmail)
        {
            setError('Entre ton adresse email.');
            return;
        }
        setLoading(true);
        setError('');
        setSuccess('');
        setResetComplete(false);
        try
        {
            const res = await apiRequest<{ message: string }>(apiUrl, '/auth/forgot-password', {
                method: 'POST',
                body: { email: cleanEmail },
            });
            setSuccess(res.message);
            setStep('confirm');
        }
        catch (err)
        {
            if (err instanceof Error)
                setError(err.message);
            else
                setError('Impossible d\'envoyer le mail.');
        }
        finally
        {
            setLoading(false);
        }
    }

    async function handleReset()
    {
        if (loading)
            return;
        const cleanToken = extractQueryToken(token);
        if (!cleanToken || !newPassword)
        {
            setError('Entre le code reçu par mail et ton nouveau mot de passe.');
            return;
        }
        setLoading(true);
        setError('');
        setSuccess('');
        try
        {
            const res = await apiRequest<{ message: string }>(apiUrl, '/auth/reset-password', {
                method: 'POST',
                body: { token: cleanToken, newPassword },
            });
            await onResetDone();
            setToken('');
            setNewPassword('');
            setResetComplete(true);
            setSuccess(res.message);
        }
        catch (err)
        {
            if (err instanceof Error)
                setError(err.message);
            else
                setError('Code invalide ou mot de passe trop faible.');
        }
        finally
        {
            setLoading(false);
        }
    }

    if (step === 'confirm')
    {
        let doneLabel: string | undefined;
        let doneAction: (() => void) | undefined;
        if (resetComplete)
        {
            doneLabel = 'Se connecter →';
            doneAction = onBack;
        }

        return (
            <View style={styles.card}>
                <Text style={styles.title}>Nouveau mot de passe</Text>
                <Text style={styles.subtitle}>
                    Choisis un nouveau mot de passe avec le lien ou le code reçu par email.
                </Text>

                <AlertBanner
                    kind="success"
                    message={success}
                    onDismiss={() => setSuccess('')}
                    actionLabel={doneLabel}
                    onAction={doneAction}
                />
                <AlertBanner kind="error" message={error} onDismiss={() => setError('')} />

                <Field
                    label="Code ou lien reçu par mail"
                    value={token}
                    onChangeText={setToken}
                    placeholder="Colle le lien ou le code"
                    autoCapitalize="none"
                    returnKeyType="next"
                    onSubmitEditing={() => passwordRef.current?.focus()}
                />
                <Field
                    inputRef={passwordRef}
                    label="Nouveau mot de passe"
                    value={newPassword}
                    onChangeText={setNewPassword}
                    placeholder="Choisis un mot de passe solide"
                    autoCapitalize="none"
                    autoComplete="new-password"
                    textContentType="newPassword"
                    secureTextEntry
                    returnKeyType="done"
                    onSubmitEditing={handleReset}
                />
                <PasswordStrength password={newPassword} />

                <SimpleButton
                    title="Changer le mot de passe"
                    icon="key-outline"
                    onPress={handleReset}
                    loading={loading}
                />

                <View style={styles.cardFooter}>
                    <Pressable onPress={() => setStep('request')} hitSlop={8} accessibilityRole="button">
                        <Text style={styles.inlineLink}>Renvoyer un mail</Text>
                    </Pressable>
                    <Text style={styles.footerText}>·</Text>
                    <Pressable onPress={onBack} hitSlop={8} accessibilityRole="button">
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

            <AlertBanner kind="success" message={success} onDismiss={() => setSuccess('')} />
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
                returnKeyType="send"
                onSubmitEditing={handleForgot}
            />
            <SimpleButton
                title="Envoyer le lien"
                icon="mail-outline"
                onPress={handleForgot}
                loading={loading}
            />

            <View style={styles.cardFooter}>
                <Pressable onPress={() => setStep('confirm')} hitSlop={8} accessibilityRole="button">
                    <Text style={styles.inlineLink}>J'ai déjà un code</Text>
                </Pressable>
                <Text style={styles.footerText}>·</Text>
                <Pressable onPress={onBack} hitSlop={8} accessibilityRole="button">
                    <Text style={styles.inlineLink}>Retour</Text>
                </Pressable>
            </View>
        </View>
    );
}

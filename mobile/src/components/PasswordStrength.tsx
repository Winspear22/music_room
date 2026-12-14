/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   PasswordStrength.tsx                               :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: adnen <adnen@student.42.fr>                +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/14 05:02:00 by adnen             #+#    #+#             */
/*   Updated: 2026/12/14 05:02:00 by adnen            ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, Text, View } from 'react-native';
import { COLORS } from '../styles/styles';

interface PasswordStrengthProps
{
    password: string;
}

export function PasswordStrength({ password }: PasswordStrengthProps)
{
    if (!password)
        return null;

    const checks = [
        { label: '10+ caractères', ok: password.length >= 10 },
        { label: 'Majuscule', ok: /[A-Z]/.test(password) },
        { label: 'Minuscule', ok: /[a-z]/.test(password) },
        { label: 'Chiffre & spécial', ok: /\d/.test(password) && /[^a-zA-Z0-9]/.test(password) },
    ];

    const score = checks.filter((item) => item.ok).length;

    let barColor = COLORS.danger;
    let levelText = 'Faible';
    if (score === 2)
    {
        barColor = COLORS.warning;
        levelText = 'Moyen';
    }
    if (score === 3)
    {
        barColor = COLORS.warning;
        levelText = 'Presque bon';
    }
    if (score === 4)
    {
        barColor = COLORS.success;
        levelText = 'Robuste';
    }

    return (
        <View style={localStyles.wrap}>
            <View style={localStyles.barRow}>
                {[1, 2, 3, 4].map((step) =>
                {
                    let segBg = COLORS.surfaceSubtle;
                    if (score >= step)
                        segBg = barColor;
                    return (
                        <View
                            key={step}
                            style={[localStyles.segment, { backgroundColor: segBg }]}
                        />
                    );
                })}
                <Text style={[localStyles.level, { color: barColor }]}>{levelText}</Text>
            </View>
            <View style={localStyles.checksRow}>
                {checks.map((item) =>
                {
                    let itemColor = COLORS.textMuted;
                    let icon: keyof typeof Ionicons.glyphMap = 'ellipse-outline';
                    if (item.ok)
                    {
                        itemColor = COLORS.success;
                        icon = 'checkmark-circle';
                    }
                    return (
                        <View key={item.label} style={localStyles.checkItem}>
                            <Ionicons name={icon} size={14} color={itemColor} />
                            <Text style={[localStyles.checkText, { color: itemColor }]}>
                                {item.label}
                            </Text>
                        </View>
                    );
                })}
            </View>
        </View>
    );
}

const localStyles = StyleSheet.create({
    wrap: {
        marginTop: -6,
        marginBottom: 14,
        gap: 8,
    },
    barRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
    },
    segment: {
        flex: 1,
        height: 4,
        borderRadius: 999,
    },
    level: {
        fontSize: 12,
        fontWeight: '700',
        marginLeft: 4,
    },
    checksRow: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 10,
    },
    checkItem: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
    },
    checkText: {
        fontSize: 12,
        fontWeight: '500',
    },
});

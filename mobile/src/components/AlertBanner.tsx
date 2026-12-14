/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   AlertBanner.tsx                                    :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: adnen <adnen@student.42.fr>                +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/08 04:05:00 by adnen             #+#    #+#             */
/*   Updated: 2026/12/14 05:00:00 by adnen            ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { COLORS } from '../styles/styles';

interface AlertBannerProps
{
    kind: 'error' | 'success';
    message: string;
    onDismiss?: () => void;
    actionLabel?: string;
    onAction?: () => void;
}

export function AlertBanner({
    kind,
    message,
    onDismiss,
    actionLabel,
    onAction,
}: AlertBannerProps)
{
    if (!message)
        return null;

    let bg = COLORS.dangerBg;
    let borderColor = COLORS.dangerBorder;
    let textColor = COLORS.dangerText;
    let iconName: keyof typeof Ionicons.glyphMap = 'alert-circle';
    if (kind === 'success')
    {
        bg = COLORS.successBg;
        borderColor = COLORS.successBorder;
        textColor = COLORS.successText;
        iconName = 'checkmark-circle';
    }

    return (
        <View
            accessibilityRole="alert"
            accessibilityLiveRegion="assertive"
            style={[localStyles.box, { backgroundColor: bg, borderColor }]}
        >
            <View style={localStyles.row}>
                <Ionicons name={iconName} size={20} color={textColor} style={localStyles.icon} />
                <View style={localStyles.body}>
                    <Text style={[localStyles.text, { color: textColor }]}>{message}</Text>
                    {actionLabel && onAction && (
                        <Pressable
                            onPress={onAction}
                            hitSlop={8}
                            accessibilityRole="button"
                            style={localStyles.actionBtn}
                        >
                            <Text style={[localStyles.actionText, { color: textColor }]}>
                                {actionLabel}
                            </Text>
                        </Pressable>
                    )}
                </View>
                {onDismiss && (
                    <Pressable
                        onPress={onDismiss}
                        hitSlop={8}
                        accessibilityRole="button"
                        accessibilityLabel="Fermer le message"
                        style={localStyles.closeBtn}
                    >
                        <Ionicons name="close" size={18} color={textColor} />
                    </Pressable>
                )}
            </View>
        </View>
    );
}

const localStyles = StyleSheet.create({
    box: {
        borderWidth: 1,
        borderRadius: 12,
        paddingVertical: 12,
        paddingHorizontal: 14,
        marginBottom: 14,
    },
    row: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: 10,
    },
    icon: {
        marginTop: 1,
    },
    body: {
        flex: 1,
    },
    text: {
        fontSize: 13,
        fontWeight: '500',
        lineHeight: 19,
    },
    actionBtn: {
        marginTop: 8,
        alignSelf: 'flex-start',
        paddingVertical: 4,
    },
    actionText: {
        fontSize: 13,
        fontWeight: '700',
        textDecorationLine: 'underline',
    },
    closeBtn: {
        minWidth: 32,
        minHeight: 32,
        alignItems: 'center',
        justifyContent: 'center',
    },
});

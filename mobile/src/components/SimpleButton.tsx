/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   SimpleButton.tsx                                   :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: adnen <adnen@student.42.fr>                +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/07 06:33:31 by adnen             #+#    #+#             */
/*   Updated: 2026/12/14 05:00:00 by adnen            ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import { Ionicons } from '@expo/vector-icons';
import { ActivityIndicator, Pressable, StyleSheet, Text, type ViewStyle } from 'react-native';
import { COLORS } from '../styles/styles';

interface SimpleButtonProps
{
    title: string;
    onPress: () => void;
    loading?: boolean;
    disabled?: boolean;
    variant?: 'primary' | 'outline' | 'danger' | 'ghost';
    compact?: boolean;
    icon?: keyof typeof Ionicons.glyphMap;
}

export function SimpleButton({
    title,
    onPress,
    loading = false,
    disabled = false,
    variant = 'primary',
    compact = false,
    icon,
}: SimpleButtonProps)
{
    const isDisabled = disabled || loading;

    let bg = COLORS.accent;
    let borderColor = COLORS.accent;
    let textColor = COLORS.accentText;

    if (variant === 'outline')
    {
        bg = COLORS.surfaceSubtle;
        borderColor = COLORS.borderStrong;
        textColor = COLORS.text;
    }
    if (variant === 'danger')
    {
        bg = COLORS.dangerBg;
        borderColor = COLORS.dangerBorder;
        textColor = COLORS.dangerText;
    }
    if (variant === 'ghost')
    {
        bg = 'transparent';
        borderColor = 'transparent';
        textColor = COLORS.textSecondary;
    }

    return (
        <Pressable
            onPress={onPress}
            disabled={isDisabled}
            accessibilityRole="button"
            accessibilityLabel={title}
            accessibilityState={{ disabled: isDisabled, busy: loading }}
            style={({ pressed }) =>
            {
                let opacity = 1;
                if (isDisabled)
                    opacity = 0.5;
                else if (pressed)
                    opacity = 0.82;

                let activeBg = bg;
                if (pressed && variant === 'primary')
                    activeBg = COLORS.accentPressed;

                const styleList: ViewStyle[] = [
                    localStyles.base,
                    {
                        backgroundColor: activeBg,
                        borderColor,
                        opacity,
                    },
                ];
                if (compact)
                    styleList.push(localStyles.compact);
                return styleList;
            }}
        >
            {loading && <ActivityIndicator size="small" color={textColor} />}
            {!loading && icon && <Ionicons name={icon} size={16} color={textColor} />}
            <Text style={[localStyles.label, { color: textColor }]} numberOfLines={1}>
                {title}
            </Text>
        </Pressable>
    );
}

const localStyles = StyleSheet.create({
    base: {
        width: '100%',
        minHeight: 46,
        paddingVertical: 11,
        paddingHorizontal: 16,
        borderRadius: 10,
        borderWidth: 1,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        marginTop: 4,
    },
    compact: {
        width: 'auto',
        minHeight: 42,
        paddingVertical: 9,
        paddingHorizontal: 14,
        marginTop: 0,
    },
    label: {
        fontSize: 14,
        fontWeight: '700',
    },
});

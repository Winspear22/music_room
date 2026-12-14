/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   OAuthButton.tsx                                    :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: adnen <adnen@student.42.fr>                +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/14 05:01:00 by adnen             #+#    #+#             */
/*   Updated: 2026/12/14 05:18:00 by adnen            ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Path, Polygon } from 'react-native-svg';
import { formatProviderLabel, type OAuthProvider } from '../api/oauth';
import { COLORS } from '../styles/styles';

export function ProviderLogo({ provider, size = 18 }: { provider: OAuthProvider; size?: number })
{
    if (provider === 'google')
    {
        return (
            <Svg width={size} height={size} viewBox="0 0 24 24">
                <Path
                    fill="#4285F4"
                    d="M23.52 12.27c0-.85-.08-1.68-.22-2.48H12v4.69h6.46a5.52 5.52 0 0 1-2.39 3.62v3.01h3.87c2.26-2.08 3.58-5.15 3.58-8.84z"
                />
                <Path
                    fill="#34A853"
                    d="M12 24c3.24 0 5.96-1.07 7.94-2.9l-3.87-3.01c-1.07.72-2.45 1.15-4.07 1.15-3.13 0-5.78-2.11-6.73-4.96H1.27v3.1A12 12 0 0 0 12 24z"
                />
                <Path
                    fill="#FBBC05"
                    d="M5.27 14.28A7.2 7.2 0 0 1 4.9 12c0-.79.14-1.56.37-2.28v-3.1H1.27A12 12 0 0 0 0 12c0 1.94.46 3.77 1.27 5.38l4-3.1z"
                />
                <Path
                    fill="#EA4335"
                    d="M12 4.76c1.76 0 3.34.61 4.59 1.8l3.44-3.44C17.95 1.19 15.23 0 12 0A12 12 0 0 0 1.27 6.62l4 3.1C6.22 6.87 8.87 4.76 12 4.76z"
                />
            </Svg>
        );
    }

    if (provider === 'facebook')
    {
        return (
            <Svg width={size} height={size} viewBox="0 0 24 24">
                <Path
                    fill="#1877F2"
                    d="M24 12.07C24 5.41 18.63 0 12 0S0 5.41 0 12.07c0 6.02 4.39 11.01 10.13 11.93v-8.44H7.08v-3.49h3.05V9.41c0-3.02 1.79-4.69 4.53-4.69 1.31 0 2.69.23 2.69.23v2.97h-1.52c-1.49 0-1.96.93-1.96 1.89v2.26h3.33l-.53 3.49h-2.8V24C19.61 23.08 24 18.09 24 12.07z"
                />
            </Svg>
        );
    }

    return (
        <Svg width={size + 4} height={size} viewBox="0 0 96 68">
            <Polygon fill="#FFFFFF" points="0,44 36,44 36,68 48,68 48,32 16,32 48,0 32,0 0,32" />
            <Polygon fill="#FFFFFF" points="56,0 56,16 72,0" />
            <Polygon fill="#FFFFFF" points="84,0 56,28 56,44 72,44 96,20 96,0" />
            <Polygon fill="#FFFFFF" points="96,32 72,56 72,68 96,68" />
        </Svg>
    );
}

interface OAuthButtonProps
{
    provider: OAuthProvider;
    onPress: () => void;
    disabled?: boolean;
    label?: string;
}

export function OAuthButton({ provider, onPress, disabled = false, label }: OAuthButtonProps)
{
    const displayLabel = label ?? formatProviderLabel(provider);

    return (
        <Pressable
            onPress={onPress}
            disabled={disabled}
            accessibilityRole="button"
            accessibilityLabel={`Continuer avec ${displayLabel}`}
            accessibilityState={{ disabled }}
            style={({ pressed }) =>
            {
                let opacity = 1;
                if (disabled)
                    opacity = 0.5;
                else if (pressed)
                    opacity = 0.8;
                return [localStyles.btn, { opacity }];
            }}
        >
            <View style={localStyles.logoWrap}>
                <ProviderLogo provider={provider} size={18} />
            </View>
            <Text style={localStyles.label} numberOfLines={1}>
                {displayLabel}
            </Text>
        </Pressable>
    );
}

const localStyles = StyleSheet.create({
    btn: {
        flex: 1,
        minWidth: 100,
        minHeight: 46,
        backgroundColor: COLORS.surfaceSubtle,
        borderWidth: 1,
        borderColor: COLORS.borderStrong,
        borderRadius: 10,
        paddingVertical: 10,
        paddingHorizontal: 10,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
    },
    logoWrap: {
        alignItems: 'center',
        justifyContent: 'center',
    },
    label: {
        fontSize: 13,
        fontWeight: '700',
        color: COLORS.text,
    },
});

/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   ToastProvider.tsx                                  :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: adnen <adnen@student.42.fr>                +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/14 04:57:00 by adnen             #+#    #+#             */
/*   Updated: 2026/12/14 05:18:00 by adnen            ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import { Ionicons } from '@expo/vector-icons';
import { createContext, type ReactNode, useContext, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { COLORS } from '../styles/styles';

export type ToastKind = 'success' | 'error' | 'info';

interface ToastItem
{
    id: number;
    kind: ToastKind;
    message: string;
}

interface ToastContextValue
{
    showToast: (message: string, kind?: ToastKind) => void;
    clearToast: () => void;
}

const ToastContext = createContext<ToastContextValue>({
    showToast: () => undefined,
    clearToast: () => undefined,
});

const AUTO_DISMISS_MS = 3400;

export function ToastProvider({ children }: { children: ReactNode })
{
    const insets = useSafeAreaInsets();
    const { width } = useWindowDimensions();
    const [toast, setToast] = useState<ToastItem | null>(null);
    const idRef = useRef(0);
    const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    function clearToast()
    {
        if (timerRef.current)
        {
            clearTimeout(timerRef.current);
            timerRef.current = null;
        }
        setToast(null);
    }

    function showToast(message: string, kind: ToastKind = 'success')
    {
        const trimmed = message.trim();
        if (!trimmed)
            return;
        if (timerRef.current)
            clearTimeout(timerRef.current);
        idRef.current += 1;
        setToast({ id: idRef.current, kind, message: trimmed });
        timerRef.current = setTimeout(() =>
        {
            setToast(null);
            timerRef.current = null;
        }, AUTO_DISMISS_MS);
    }

    useEffect(() =>
    {
        return () =>
        {
            if (timerRef.current)
                clearTimeout(timerRef.current);
        };
    }, []);

    let overlay = null;
    if (toast)
    {
        let accentColor = COLORS.success;
        let iconName: keyof typeof Ionicons.glyphMap = 'checkmark-circle';
        if (toast.kind === 'error')
        {
            accentColor = COLORS.danger;
            iconName = 'alert-circle';
        }
        if (toast.kind === 'info')
        {
            accentColor = COLORS.accent;
            iconName = 'information-circle';
        }

        let containerAlign: ViewStyle = localStyles.overlayMobile;
        if (width >= 640)
            containerAlign = localStyles.overlayDesktop;

        overlay = (
            <View
                pointerEvents="box-none"
                style={[localStyles.overlayBase, containerAlign, { top: insets.top + 68 }]}
            >
                <View
                    accessibilityRole="alert"
                    accessibilityLiveRegion="polite"
                    style={[localStyles.toastCard, { borderColor: accentColor }]}
                >
                    <Ionicons name={iconName} size={20} color={accentColor} />
                    <Text style={localStyles.toastText} numberOfLines={3}>
                        {toast.message}
                    </Text>
                    <Pressable
                        onPress={clearToast}
                        hitSlop={10}
                        accessibilityRole="button"
                        accessibilityLabel="Fermer la notification"
                        style={localStyles.closeBtn}
                    >
                        <Ionicons name="close" size={18} color={COLORS.textMuted} />
                    </Pressable>
                </View>
            </View>
        );
    }

    return (
        <ToastContext.Provider value={{ showToast, clearToast }}>
            {children}
            {overlay}
        </ToastContext.Provider>
    );
}

export function useToast(): ToastContextValue
{
    return useContext(ToastContext);
}

const localStyles = StyleSheet.create({
    overlayBase: {
        position: 'absolute',
        left: 16,
        right: 16,
        zIndex: 999,
    },
    overlayMobile: {
        alignItems: 'center',
    },
    overlayDesktop: {
        alignItems: 'flex-end',
    },
    toastCard: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        maxWidth: 420,
        width: '100%',
        paddingVertical: 12,
        paddingHorizontal: 14,
        backgroundColor: COLORS.cardElevated,
        borderRadius: 12,
        borderWidth: 1.5,
        shadowColor: '#000000',
        shadowOpacity: 0.24,
        shadowRadius: 14,
        shadowOffset: { width: 0, height: 6 },
        elevation: 8,
    },
    toastText: {
        flex: 1,
        fontSize: 13,
        fontWeight: '600',
        color: COLORS.text,
        lineHeight: 18,
    },
    closeBtn: {
        minWidth: 32,
        minHeight: 32,
        alignItems: 'center',
        justifyContent: 'center',
    },
});

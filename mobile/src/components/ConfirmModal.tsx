/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   ConfirmModal.tsx                                   :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: adnen <adnen@student.42.fr>                +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/14 04:58:00 by adnen             #+#    #+#             */
/*   Updated: 2026/12/14 05:18:00 by adnen            ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import { Ionicons } from '@expo/vector-icons';
import { createContext, type ReactNode, useContext, useEffect, useRef, useState } from 'react';
import { Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { COLORS } from '../styles/styles';

export interface ConfirmOptions
{
    title: string;
    message: string;
    confirmLabel?: string;
    cancelLabel?: string;
    destructive?: boolean;
}

interface ConfirmContextValue
{
    confirm: (options: ConfirmOptions) => Promise<boolean>;
}

const ConfirmContext = createContext<ConfirmContextValue>({
    confirm: () => Promise.resolve(false),
});

export function ConfirmProvider({ children }: { children: ReactNode })
{
    const [request, setRequest] = useState<ConfirmOptions | null>(null);
    const resolverRef = useRef<((accepted: boolean) => void) | null>(null);

    function finish(accepted: boolean)
    {
        const resolve = resolverRef.current;
        resolverRef.current = null;
        setRequest(null);
        if (resolve)
            resolve(accepted);
    }

    function confirm(options: ConfirmOptions): Promise<boolean>
    {
        if (resolverRef.current)
            resolverRef.current(false);
        return new Promise((resolve) =>
        {
            resolverRef.current = resolve;
            setRequest(options);
        });
    }

    // Touche Échap sur Web pour fermer la modale proprement
    useEffect(() =>
    {
        if (Platform.OS !== 'web' || !request)
            return undefined;
        function handleKeyDown(event: KeyboardEvent)
        {
            if (event.key === 'Escape')
                finish(false);
        }
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [request]);

    const isDestructive = Boolean(request?.destructive);
    let iconColor = COLORS.accent;
    let iconBg = COLORS.accentSoft;
    let iconName: keyof typeof Ionicons.glyphMap = 'help-circle';
    let confirmBg = COLORS.accent;
    if (isDestructive)
    {
        iconColor = COLORS.danger;
        iconBg = COLORS.dangerBg;
        iconName = 'warning';
        confirmBg = COLORS.danger;
    }

    const confirmText = request?.confirmLabel ?? 'Confirmer';
    const cancelText = request?.cancelLabel ?? 'Annuler';

    return (
        <ConfirmContext.Provider value={{ confirm }}>
            {children}
            <Modal
                visible={request !== null}
                transparent
                animationType="fade"
                onRequestClose={() => finish(false)}
            >
                <Pressable style={localStyles.backdrop} onPress={() => finish(false)}>
                    <Pressable onPress={(e) => e.stopPropagation()} style={localStyles.dialog}>
                        <View style={localStyles.headerRow}>
                            <View style={[localStyles.iconBadge, { backgroundColor: iconBg }]}>
                                <Ionicons name={iconName} size={22} color={iconColor} />
                            </View>
                            <Text style={localStyles.title}>{request?.title ?? ''}</Text>
                        </View>

                        <Text style={localStyles.message}>{request?.message ?? ''}</Text>

                        <View style={localStyles.actions}>
                            <Pressable
                                onPress={() => finish(false)}
                                accessibilityRole="button"
                                style={({ pressed }) =>
                                {
                                    let opacity = 1;
                                    if (pressed)
                                        opacity = 0.78;
                                    return [localStyles.cancelBtn, { opacity }];
                                }}
                            >
                                <Text style={localStyles.cancelText}>{cancelText}</Text>
                            </Pressable>
                            <Pressable
                                onPress={() => finish(true)}
                                accessibilityRole="button"
                                style={({ pressed }) =>
                                {
                                    let opacity = 1;
                                    if (pressed)
                                        opacity = 0.84;
                                    return [
                                        localStyles.actionBtn,
                                        { backgroundColor: confirmBg, borderColor: confirmBg, opacity },
                                    ];
                                }}
                            >
                                <Text style={localStyles.confirmText}>{confirmText}</Text>
                            </Pressable>
                        </View>
                    </Pressable>
                </Pressable>
            </Modal>
        </ConfirmContext.Provider>
    );
}

export function useConfirm(): ConfirmContextValue
{
    return useContext(ConfirmContext);
}

const localStyles = StyleSheet.create({
    backdrop: {
        flex: 1,
        backgroundColor: COLORS.modalBackdrop,
        alignItems: 'center',
        justifyContent: 'center',
        padding: 20,
    },
    dialog: {
        width: '100%',
        maxWidth: 420,
        backgroundColor: COLORS.cardElevated,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: COLORS.borderStrong,
        padding: 22,
        gap: 14,
        shadowColor: '#000000',
        shadowOpacity: 0.3,
        shadowRadius: 20,
        shadowOffset: { width: 0, height: 10 },
        elevation: 12,
    },
    headerRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
    },
    iconBadge: {
        width: 40,
        height: 40,
        borderRadius: 12,
        alignItems: 'center',
        justifyContent: 'center',
    },
    title: {
        flex: 1,
        fontSize: 17,
        fontWeight: '700',
        color: COLORS.text,
        lineHeight: 22,
    },
    message: {
        fontSize: 14,
        color: COLORS.textSecondary,
        lineHeight: 20,
    },
    actions: {
        flexDirection: 'row',
        justifyContent: 'flex-end',
        flexWrap: 'wrap',
        gap: 10,
        marginTop: 6,
    },
    actionBtn: {
        minHeight: 44,
        paddingHorizontal: 16,
        paddingVertical: 10,
        borderRadius: 10,
        borderWidth: 1,
        alignItems: 'center',
        justifyContent: 'center',
    },
    cancelBtn: {
        minHeight: 44,
        paddingHorizontal: 16,
        paddingVertical: 10,
        borderRadius: 10,
        backgroundColor: COLORS.surfaceSubtle,
        borderWidth: 1,
        borderColor: COLORS.borderStrong,
        alignItems: 'center',
        justifyContent: 'center',
    },
    cancelText: {
        fontSize: 14,
        fontWeight: '700',
        color: COLORS.text,
    },
    confirmText: {
        fontSize: 14,
        fontWeight: '700',
        color: '#FFFFFF',
    },
});

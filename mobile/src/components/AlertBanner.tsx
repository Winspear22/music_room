/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   AlertBanner.tsx                                    :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: adnen <adnen@student.42.fr>                +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/08 04:12:00 by adnen             #+#    #+#             */
/*   Updated: 2026/12/08 04:12:00 by adnen            ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import { Pressable, Text, View } from 'react-native';
import { styles } from '../styles/styles';

interface AlertBannerProps
{
    kind: 'error' | 'success';
    message: string;
    onDismiss: () => void;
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
    if (message === '')
        return null;

    let boxStyle = styles.alertSuccess;
    let textStyle = styles.alertSuccessText;
    if (kind === 'error')
    {
        boxStyle = styles.alertError;
        textStyle = styles.alertErrorText;
    }

    let actionView = null;
    if (actionLabel && onAction)
    {
        actionView = (
            <Pressable style={styles.alertAction} onPress={onAction}>
                <Text style={styles.inlineLink}>{actionLabel}</Text>
            </Pressable>
        );
    }

    return (
        <View style={boxStyle}>
            <View style={styles.alertRow}>
                <View style={styles.alertBody}>
                    <Text style={textStyle}>{message}</Text>
                    {actionView}
                </View>
                <Pressable onPress={onDismiss} hitSlop={8}>
                    <Text style={styles.alertClose}>✕</Text>
                </Pressable>
            </View>
        </View>
    );
}

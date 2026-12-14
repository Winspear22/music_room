/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   Skeleton.tsx                                       :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: adnen <adnen@student.42.fr>                +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/14 05:04:00 by adnen             #+#    #+#             */
/*   Updated: 2026/12/14 05:18:00 by adnen            ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import { useEffect, useRef } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import { COLORS } from '../styles/styles';

export function SkeletonBlock({ height = 16, width = '100%' }: { height?: number; width?: number | `${number}%` })
{
    const opacity = useRef(new Animated.Value(0.45)).current;

    useEffect(() =>
    {
        const loop = Animated.loop(
            Animated.sequence([
                Animated.timing(opacity, { toValue: 0.9, duration: 700, useNativeDriver: false }),
                Animated.timing(opacity, { toValue: 0.45, duration: 700, useNativeDriver: false }),
            ]),
        );
        loop.start();
        return () => loop.stop();
    }, [opacity]);

    return <Animated.View style={[localStyles.block, { height, width, opacity }]} />;
}

export function SkeletonCard()
{
    return (
        <View style={localStyles.card}>
            <View style={localStyles.headerRow}>
                <SkeletonBlock height={48} width={48} />
                <View style={localStyles.lines}>
                    <SkeletonBlock height={16} width="55%" />
                    <SkeletonBlock height={12} width="35%" />
                </View>
            </View>
            <SkeletonBlock height={14} width="90%" />
            <SkeletonBlock height={14} width="72%" />
        </View>
    );
}

const localStyles = StyleSheet.create({
    block: {
        borderRadius: 8,
        backgroundColor: COLORS.skeletonBase,
    },
    card: {
        backgroundColor: COLORS.card,
        borderRadius: 16,
        borderWidth: 1,
        borderColor: COLORS.border,
        padding: 20,
        gap: 12,
    },
    headerRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 14,
    },
    lines: {
        flex: 1,
        gap: 8,
    },
});

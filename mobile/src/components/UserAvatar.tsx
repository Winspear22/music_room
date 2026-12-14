/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   UserAvatar.tsx                                     :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: adnen <adnen@student.42.fr>                +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/08 05:24:00 by adnen             #+#    #+#             */
/*   Updated: 2026/12/14 05:00:00 by adnen            ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import { useEffect, useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { isHttpUrl } from '../api/client';
import { COLORS } from '../styles/styles';

const AVATAR_PALETTE = [
    '#E11D48',
    '#7C3AED',
    '#2563EB',
    '#0891B2',
    '#059669',
    '#D97706',
    '#DB2777',
    '#4F46E5',
];

function pickAvatarColor(seed: string): string
{
    const hash = Array.from(seed).reduce((acc, ch) => (acc * 31 + ch.charCodeAt(0)) % 997, 7);
    return AVATAR_PALETTE[Math.abs(hash) % AVATAR_PALETTE.length];
}

function buildInitials(username: string, displayName: string | null): string
{
    const raw = (displayName ?? '').trim() || username.trim();
    const parts = raw.split(/[\s_-]+/).filter((p) => p.length > 0);
    if (parts.length >= 2)
    {
        const first = Array.from(parts[0])[0] ?? '';
        const second = Array.from(parts[1])[0] ?? '';
        return `${first}${second}`.toUpperCase();
    }
    return Array.from(raw).slice(0, 2).join('').toUpperCase();
}

interface UserAvatarProps
{
    username: string;
    displayName: string | null;
    avatarUrl: string | null;
    size?: 'xs' | 'sm' | 'md' | 'lg';
}

export function UserAvatar({ username, displayName, avatarUrl, size = 'md' }: UserAvatarProps)
{
    const [failed, setFailed] = useState(false);

    useEffect(() =>
    {
        setFailed(false);
    }, [avatarUrl]);

    let dim = 48;
    let fontSize = 17;
    if (size === 'xs')
    {
        dim = 28;
        fontSize = 11;
    }
    if (size === 'sm')
    {
        dim = 40;
        fontSize = 14;
    }
    if (size === 'lg')
    {
        dim = 64;
        fontSize = 22;
    }

    const bg = pickAvatarColor(username);
    const initials = buildInitials(username, displayName);
    const radius = dim / 2;

    if (avatarUrl && isHttpUrl(avatarUrl) && !failed)
    {
        return (
            <View
                style={[
                    localStyles.frame,
                    {
                        width: dim,
                        height: dim,
                        borderRadius: radius,
                        backgroundColor: bg,
                    },
                ]}
            >
                <Image
                    source={{ uri: avatarUrl }}
                    resizeMode="cover"
                    style={{ width: dim, height: dim, borderRadius: radius }}
                    onError={() => setFailed(true)}
                />
            </View>
        );
    }

    return (
        <View
            style={[
                localStyles.frame,
                {
                    width: dim,
                    height: dim,
                    borderRadius: radius,
                    backgroundColor: bg,
                },
            ]}
        >
            <Text style={[localStyles.text, { fontSize }]}>{initials}</Text>
        </View>
    );
}

const localStyles = StyleSheet.create({
    frame: {
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
        borderWidth: 1.5,
        borderColor: COLORS.borderStrong,
    },
    text: {
        color: '#FFFFFF',
        fontWeight: '800',
    },
});

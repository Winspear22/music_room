/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   ChibiIcon.tsx                                      :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: adnen <adnen@student.42.fr>                +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/14 05:27:00 by adnen             #+#    #+#             */
/*   Updated: 2026/12/14 05:35:20 by adnen            ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import { Image, type ImageSourcePropType, StyleSheet, View } from 'react-native';
import { COLORS } from '../styles/styles';

export type ChibiIconName = 'home' | 'rooms' | 'playlists' | 'friends';

// Toutes les tailles des stickers chibi centralisées ici
export const CHIBI_SIZES = {
    navbar: 50,
    tabBar: 36,
    card: 60,
    hero: 72,
};

export type ChibiSizeVariant = keyof typeof CHIBI_SIZES;

// Stickers chibi personnalisés (remplaçables directement dans mobile/assets/icons/)
const CHIBI_SOURCES: Record<ChibiIconName, ImageSourcePropType> = {
    home: require('../../assets/icons/home.jpg'),
    rooms: require('../../assets/icons/rooms.jpg'),
    playlists: require('../../assets/icons/playlists.jpg'),
    friends: require('../../assets/icons/friends.jpg'),
};

interface ChibiIconProps
{
    name: ChibiIconName;
    variant?: ChibiSizeVariant;
    active?: boolean;
}

export function ChibiIcon({ name, variant = 'navbar', active = false }: ChibiIconProps)
{
    const size = CHIBI_SIZES[variant];
    const radius = Math.round(size * 0.28);
    let borderColor = COLORS.border;
    let borderWidth = 1;
    if (active)
    {
        borderColor = COLORS.accent;
        borderWidth = 1.5;
    }

    return (
        <View
            style={[
                localStyles.frame,
                {
                    width: size,
                    height: size,
                    borderRadius: radius,
                    borderColor,
                    borderWidth,
                },
            ]}
        >
            <Image
                source={CHIBI_SOURCES[name]}
                resizeMode="cover"
                style={{ width: size, height: size, transform: [{ scale: 1.08 }] }}
            />
        </View>
    );
}

const localStyles = StyleSheet.create({
    frame: {
        overflow: 'hidden',
        backgroundColor: COLORS.bg,
        alignItems: 'center',
        justifyContent: 'center',
    },
});

/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   MangaBackdrop.tsx                                  :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: adnen <adnen@student.42.fr>                +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/14 04:56:00 by adnen             #+#    #+#             */
/*   Updated: 2026/12/14 05:18:00 by adnen            ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import { type ReactNode } from 'react';
import { ImageBackground, Platform, StyleSheet, View } from 'react-native';
import { COLORS } from '../styles/styles';

const MANGA_DARK = require('../../assets/wallpapers/manga-dark.jpg');

export function MangaBackdrop({ children }: { children: ReactNode })
{
    let backdropStyle = localStyles.nativeBg;
    if (Platform.OS === 'web')
        backdropStyle = localStyles.webBg;

    return (
        <View style={localStyles.root}>
            <View pointerEvents="none" style={backdropStyle}>
                <ImageBackground
                    source={MANGA_DARK}
                    resizeMode="cover"
                    style={localStyles.fill}
                    imageStyle={localStyles.fill}
                >
                    <View style={localStyles.scrim} />
                </ImageBackground>
            </View>
            <View style={localStyles.content}>{children}</View>
        </View>
    );
}

const localStyles = StyleSheet.create({
    root: {
        flex: 1,
        backgroundColor: COLORS.bg,
    },
    nativeBg: {
        position: 'absolute',
        top: 0,
        right: 0,
        bottom: 0,
        left: 0,
    },
    webBg: {
        position: 'fixed' as 'absolute',
        top: 0,
        right: 0,
        bottom: 0,
        left: 0,
        zIndex: 0,
    },
    fill: {
        flex: 1,
        width: '100%',
        height: '100%',
    },
    scrim: {
        flex: 1,
        backgroundColor: COLORS.scrim,
    },
    content: {
        flex: 1,
        zIndex: 1,
    },
});

/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   UserAvatar.tsx                                     :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: adnen <adnen@student.42.fr>                +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/08 05:24:00 by adnen             #+#    #+#             */
/*   Updated: 2026/12/08 05:24:00 by adnen            ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import { useEffect, useState } from 'react';
import { Image, Text, View } from 'react-native';
import { isHttpUrl } from '../api/client';
import { styles } from '../styles/styles';

interface UserAvatarProps
{
    username: string;
    displayName: string | null;
    avatarUrl: string | null;
    size?: 'sm' | 'md';
}

export function UserAvatar({ username, displayName, avatarUrl, size = 'md' }: UserAvatarProps)
{
    const [failed, setFailed] = useState(false);

    useEffect(() =>
    {
        setFailed(false);
    }, [avatarUrl]);

    const source = displayName || username;
    const initials = Array.from(source).slice(0, 2).join('').toUpperCase();

    let boxStyle = styles.avatar;
    let imgStyle = styles.avatarImage;
    let txtStyle = styles.avatarText;
    if (size === 'sm')
    {
        boxStyle = styles.avatarSm;
        imgStyle = styles.avatarSmImage;
        txtStyle = styles.avatarSmText;
    }

    if (avatarUrl && isHttpUrl(avatarUrl) && !failed)
    {
        return (
            <View style={boxStyle}>
                <Image
                    source={{ uri: avatarUrl }}
                    style={imgStyle}
                    onError={() => setFailed(true)}
                />
            </View>
        );
    }

    return (
        <View style={boxStyle}>
            <Text style={txtStyle}>{initials}</Text>
        </View>
    );
}

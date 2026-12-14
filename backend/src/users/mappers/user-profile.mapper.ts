/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   user-profile.mapper.ts                             :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: adnen <adnen@student.42.fr>                +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/06 02:55:13 by adnen             #+#    #+#             */
/*   Updated: 2026/12/06 02:57:03 by adnen            ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import {
  type FriendsInfo,
  type MusicPreferences,
  type PrivateInfo,
  type User,
} from '../entities/user.entity.js';

export type ProfileVisibility = 'self' | 'friend' | 'public';


// Cela sert à regrouper tout ce que l'on veut exposer d'un utilisateur
// Que ce soit pour soi même, un ami ou tout le monde
export interface ProfileResponse
{
    id: string;
    username: string;
    displayName: string | null;
    avatarUrl: string | null;
    bio: string | null;
    musicPreferences: MusicPreferences;
    friendsInfo?: FriendsInfo;
    privateInfo?: PrivateInfo;
    email?: string;
    isEmailVerified?: boolean;
    hasPassword?: boolean;
    createdAt: Date;
}

// Mapper par liste blanche (allowlist) : garantit qu'aucun champ sensible (ex: passwordHash) ne fuit
export function toProfileResponse(user: User, visibility: ProfileVisibility): ProfileResponse
{
    const base: ProfileResponse = {
        id: user.id,
        username: user.username,
        displayName: user.displayName,
        avatarUrl: user.avatarUrl,
        bio: user.bio,
        musicPreferences: user.musicPreferences ?? {},
        createdAt: user.createdAt,
    };

    if (visibility === 'friend' || visibility === 'self')
        base.friendsInfo = user.friendsInfo ?? {};

    if (visibility === 'self')
    {
        base.email = user.email;
        base.isEmailVerified = user.isEmailVerified;
        base.privateInfo = user.privateInfo ?? {};
        if (user.passwordHash !== undefined)
            base.hasPassword = Boolean(user.passwordHash);
    }

    return base;
}
/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   users.service.ts                                   :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: adnen <adnen@student.42.fr>                +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/03 07:11:28 by adnen             #+#    #+#             */
/*   Updated: 2026/12/06 03:07:24 by adnen            ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { FriendsService } from '../friends/friends.service.js';
import { type UpdateProfileDto } from './dto/update-profile.dto.js';
import { User } from './entities/user.entity.js';
import { type ProfileResponse, toProfileResponse } from './mappers/user-profile.mapper.js';

@Injectable()
export class UsersService
{
    constructor(
        @InjectRepository(User)
        private readonly usersRepo: Repository<User>,
        private readonly friendsService: FriendsService,
    ){}

    async findByIdOrFail(id: string): Promise<User> 
    {
        const user = await this.usersRepo.findOne({ where: { id } });
        if (!user)
            throw new NotFoundException('User not found');
        return user;
    }

    async getMyProfile(userId: string): Promise<ProfileResponse>
    {
        const user = await this.findByIdOrFail(userId);
        return toProfileResponse(user, 'self');
    }

    async getProfileForViewer(targetId: string, viewerId: string): Promise<ProfileResponse>
    {
        const target = await this.findByIdOrFail(targetId);
        if (target.id === viewerId)
            return toProfileResponse(target, 'self');
        const isFriend = await this.friendsService.areFriends(viewerId, target.id);
        if (isFriend)
            return toProfileResponse(target, 'friend');
        return toProfileResponse(target, 'public');
    }

    // Ne fusionne que les clés définies (évite que class-transformer ES2023 écrase avec undefined)
    // et bloque toute clé dangereuse (prototype pollution)
    private mergeDefined<T extends object>(current: T | null | undefined, patch: Partial<T>): T
    {
        const safeEntries = Object.entries(patch).filter(([key, value]) =>
            value !== undefined
            && key !== '__proto__'
            && key !== 'constructor'
            && key !== 'prototype',
        );
        return Object.assign({}, current ?? {}, Object.fromEntries(safeEntries)) as T;
    }

    async updateMyProfile(userId: string, dto: UpdateProfileDto): Promise<ProfileResponse>
    {
        const user = await this.findByIdOrFail(userId);
        if (dto.displayName !== undefined) user.displayName = dto.displayName;
        if (dto.avatarUrl !== undefined) user.avatarUrl = dto.avatarUrl;
        if (dto.bio !== undefined) user.bio = dto.bio;

        // Merge partiel sur les colonnes JSONB sans écraser les sous-clés non envoyées
        if (dto.friendsInfo !== undefined)
            user.friendsInfo = this.mergeDefined(user.friendsInfo, dto.friendsInfo);
        if (dto.privateInfo !== undefined)
            user.privateInfo = this.mergeDefined(user.privateInfo, dto.privateInfo);
        if (dto.musicPreferences !== undefined)
            user.musicPreferences = this.mergeDefined(user.musicPreferences, dto.musicPreferences);
        const saved = await this.usersRepo.save(user);
        return toProfileResponse(saved, 'self');
    }

    

}
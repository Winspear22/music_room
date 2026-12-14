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

import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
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

    private async findSelfByIdOrFail(id: string): Promise<User>
    {
        const user = await this.usersRepo
            .createQueryBuilder('u')
            .addSelect('u.passwordHash')
            .where('u.id = :id', { id })
            .getOne();
        if (!user)
            throw new NotFoundException('User not found');
        return user;
    }

    async getMyProfile(userId: string): Promise<ProfileResponse>
    {
        const user = await this.findSelfByIdOrFail(userId);
        return toProfileResponse(user, 'self');
    }

    async getProfileForViewer(targetId: string, viewerId: string): Promise<ProfileResponse>
    {
        if (targetId === viewerId)
            return this.getMyProfile(viewerId);
        const blocked = await this.friendsService.isBlockedBetween(viewerId, targetId);
        if (blocked)
            throw new NotFoundException('User not found');
        const target = await this.findByIdOrFail(targetId);
        if (!target.isEmailVerified)
            throw new NotFoundException('User not found');
        const isFriend = await this.friendsService.areFriends(viewerId, target.id);
        if (isFriend)
            return toProfileResponse(target, 'friend');
        return toProfileResponse(target, 'public');
    }

    // Recherche publique par pseudo/nom uniquement (jamais par email, wildcards échappés, exclut bloqués)
    async searchUsers(rawQuery: unknown, viewerId: string): Promise<ProfileResponse[]>
    {
        if (typeof rawQuery !== 'string')
            throw new BadRequestException('Search query must be a string');
        const trimmed = rawQuery.trim();
        if (trimmed.includes('\0'))
            throw new BadRequestException('Search query contains invalid characters');
        if (trimmed.length < 2 || trimmed.length > 50)
            throw new BadRequestException('Search query must be between 2 and 50 characters');

        const escaped = trimmed.replaceAll('\\', '\\\\').replaceAll('%', '\\%').replaceAll('_', '\\_');
        const pattern = `%${escaped}%`;

        const rows = await this.usersRepo
            .createQueryBuilder('u')
            .where('u.id <> :viewerId', { viewerId })
            .andWhere('u.isEmailVerified = true')
            .andWhere(
                `(u.username ILIKE :pattern ESCAPE '\\' OR u.displayName ILIKE :pattern ESCAPE '\\')`,
                { pattern },
            )
            .andWhere(
                `NOT EXISTS (
                    SELECT 1 FROM user_blocks b
                    WHERE (b."blockerId" = :viewerId AND b."blockedId" = u.id)
                       OR (b."blockerId" = u.id AND b."blockedId" = :viewerId)
                )`,
                { viewerId },
            )
            .orderBy('LOWER(u.username)', 'ASC')
            .limit(20)
            .getMany();

        return rows.map((u) => toProfileResponse(u, 'public'));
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
        const user = await this.findSelfByIdOrFail(userId);
        if (dto.displayName !== undefined) user.displayName = dto.displayName;
        if (dto.avatarUrl !== undefined) user.avatarUrl = dto.avatarUrl;
        if (dto.bio !== undefined) user.bio = dto.bio;

        // Merge partiel sur les colonnes JSONB sans écraser les sous-clés non envoyées
        if (dto.friendsInfo)
            user.friendsInfo = this.mergeDefined(user.friendsInfo, dto.friendsInfo);
        if (dto.privateInfo)
            user.privateInfo = this.mergeDefined(user.privateInfo, dto.privateInfo);
        if (dto.musicPreferences)
            user.musicPreferences = this.mergeDefined(user.musicPreferences, dto.musicPreferences);
        const saved = await this.usersRepo.save(user);
        return toProfileResponse(saved, 'self');
    }

    

}
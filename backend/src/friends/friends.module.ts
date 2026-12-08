/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   friends.module.ts                                  :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: adnen <adnen@student.42.fr>                +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/03 03:56:14 by adnen             #+#    #+#             */
/*   Updated: 2026/12/03 06:12:48 by adnen            ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// backend/src/friends/friends.module.ts
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { User } from '../users/entities/user.entity.js';
import { Friendship } from './entities/friendship.entity.js';
import { UserBlock } from './entities/user-block.entity.js';
import { FriendsController } from './friends.controller.js';
import { FriendsService } from './friends.service.js';

@Module({
    imports: [TypeOrmModule.forFeature([Friendship, UserBlock, User])],
    controllers: [FriendsController],
    providers: [FriendsService],
    // Exporté pour que UsersService (B-ex02) puisse injecter FriendsService
    exports: [FriendsService],
})
export class FriendsModule {}
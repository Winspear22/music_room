/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   friends.service.ts                                 :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: adnen <adnen@student.42.fr>                +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/03 03:56:11 by adnen             #+#    #+#             */
/*   Updated: 2026/12/03 06:09:17 by adnen            ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  NotImplementedException 
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User } from '../users/entities/user.entity.js';
import { Friendship, FriendshipStatus } from './entities/friendship.entity.js';


@Injectable()
export class FriendsService
{
    constructor(
        @InjectRepository(Friendship)
        private readonly friendshipRepo: Repository<Friendship>,
        @InjectRepository(User)
        private readonly userRepo: Repository<User>
    ) {}

    // On recherche la relation entretenue entre le user1 et le user2, quel que soit le user qui a envoyé la requête
    private findRelationship(user1: string, user2: string): Promise<Friendship | null>
    {
        return this.friendshipRepo.findOne({
            where: 
            [
                { requesterId: user1, addresseeId: user2 },
                { requesterId: user2, addresseeId: user1 },
            ],
        });
    }
    
    // Envoie une demande d'ami à un autre utilisateur
    async sendRequest(requesterId: string, addresseeId: string): Promise <Friendship>
    {
        throw new NotImplementedException('Friends: sendRequest not implemented yet');
        // A FAIRE PLUS TARD
    }

    // Accepte une demande d'ami
    async acceptRequest(requestId: string, currentUserId: string): Promise <Friendship>
    {
        throw new NotImplementedException('Friends: acceptRequest not implemented yet');
        // A FAIRE PLUS TARD
    }
    
    // Rejette une demande d'ami
    async rejectRequest(requestId: string, currentUserId: string): Promise<Friendship>
    {
        throw new NotImplementedException('Friends: rejectRequest not implemented yet');
        // A FAIRE PLUS TARD
    }

    // Supprime complètement la relation
    async removeFriend(currentUserId: string, friendId: string): Promise<void>
    {
        throw new NotImplementedException('Friends: removeFriend not implemented yet');
        // A FAIRE PLUS TARD   
    }

    async blockUser(blockerId: string, blockedId: string): Promise<void>
    {
        throw new NotImplementedException('Friends: blockUser not implemented yet');
        // A FAIRE PLUS TARD
    }
    
    async unblockUser(blockerId: string, blockedId: string): Promise<void>
    {
        throw new NotImplementedException('Friends: unblockUser not implemented yet');
        // A FAIRE PLUS TARD
    }

    // Appelée par UsersService pour autoriser ou non l'affichage de friendsInfo (V.1)
    async areFriends(userAId: string, userBId: string): Promise<boolean>
    {
        return false;
        // A FAIRE PLUS TARD
    }

    // Appelée par UsersService pour retourner la liste des amis (V.1)
    async listFriends(userId: string)
    {
        throw new NotImplementedException('Friends: listFriends not implemented yet');
        // A FAIRE PLUS TARD
    }

}
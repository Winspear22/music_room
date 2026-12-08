/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   friends.service.ts                                 :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: adnen <adnen@student.42.fr>                +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/03 03:56:11 by adnen             #+#    #+#             */
/*   Updated: 2026/12/08 05:18:00 by adnen            ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import {
    BadRequestException,
    ConflictException,
    ForbiddenException,
    HttpException,
    HttpStatus,
    Injectable,
    NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, type EntityManager, Repository } from 'typeorm';
import { User } from '../users/entities/user.entity.js';
import { type ProfileResponse, toProfileResponse } from '../users/mappers/user-profile.mapper.js';
import { Friendship, FriendshipStatus } from './entities/friendship.entity.js';
import { UserBlock } from './entities/user-block.entity.js';

const REJECT_COOLDOWN_MS = 24 * 60 * 60 * 1000;

export interface FriendshipSummary
{
    id: string;
    requesterId: string;
    addresseeId: string;
    status: FriendshipStatus;
    createdAt: Date;
    updatedAt: Date;
}

export interface FriendRequestItem
{
    id: string;
    createdAt: Date;
    user: ProfileResponse;
}

export interface BlockedUserItem
{
    id: string;
    username: string;
    displayName: string | null;
    avatarUrl: string | null;
    blockedAt: Date;
}

function toSummary(row: Friendship): FriendshipSummary
{
    return {
        id: row.id,
        requesterId: row.requesterId,
        addresseeId: row.addresseeId,
        status: row.status,
        createdAt: row.createdAt,
        updatedAt: row.updatedAt,
    };
}

@Injectable()
export class FriendsService
{
    constructor(
        @InjectRepository(Friendship)
        private readonly friendshipRepo: Repository<Friendship>,
        @InjectRepository(UserBlock)
        private readonly blockRepo: Repository<UserBlock>,
        private readonly dataSource: DataSource,
    ) {}

    private assertNotSelf(userA: string, userB: string, message: string): void
    {
        if (userA === userB)
            throw new BadRequestException(message);
    }

    // Verrouille les 2 users par UUID trié (ORDER BY id ASC) -> 0 race condition, 0 deadlock !
    private async lockUserPair(manager: EntityManager, userA: string, userB: string): Promise<User[]>
    {
        return manager
            .createQueryBuilder(User, 'u')
            .setLock('pessimistic_write')
            .select(['u.id', 'u.isEmailVerified'])
            .where('u.id IN (:...ids)', { ids: [userA, userB] })
            .orderBy('u.id', 'ASC')
            .getMany();
    }

    private findRelationshipInTx(
        manager: EntityManager,
        user1: string,
        user2: string,
    ): Promise<Friendship | null>
    {
        return manager
            .createQueryBuilder(Friendship, 'f')
            .setLock('pessimistic_write')
            .where(
                '(f.requesterId = :u1 AND f.addresseeId = :u2) OR (f.requesterId = :u2 AND f.addresseeId = :u1)',
                { u1: user1, u2: user2 },
            )
            .getOne();
    }

    private async findBlocksBetweenInTx(
        manager: EntityManager,
        user1: string,
        user2: string,
    ): Promise<UserBlock[]>
    {
        return manager.find(UserBlock, {
            where: [
                { blockerId: user1, blockedId: user2 },
                { blockerId: user2, blockedId: user1 },
            ],
            select: { blockerId: true, blockedId: true },
        });
    }

    // Envoie une demande d'ami (auto-accepte si l'autre a déjà demandé, cooldown 24h après refus)
    async sendRequest(requesterId: string, addresseeId: string): Promise<FriendshipSummary>
    {
        this.assertNotSelf(requesterId, addresseeId, 'Cannot send a friend request to yourself');

        return this.dataSource.transaction(async (manager) =>
        {
            const users = await this.lockUserPair(manager, requesterId, addresseeId);
            const target = users.find((u) => u.id === addresseeId);
            if (!target || !target.isEmailVerified)
                throw new NotFoundException('User not found');

            const blocks = await this.findBlocksBetweenInTx(manager, requesterId, addresseeId);
            const blockedByTarget = blocks.some((b) => b.blockerId === addresseeId);
            if (blockedByTarget)
                throw new NotFoundException('User not found');

            const blockedByMe = blocks.some((b) => b.blockerId === requesterId);
            if (blockedByMe)
                throw new BadRequestException('Unblock this user before sending a friend request');

            const existing = await this.findRelationshipInTx(manager, requesterId, addresseeId);
            if (!existing)
            {
                const created = await manager.save(
                    Friendship,
                    manager.create(Friendship, {
                        requesterId,
                        addresseeId,
                        status: FriendshipStatus.PENDING,
                    }),
                );
                return toSummary(created);
            }

            if (existing.status === FriendshipStatus.ACCEPTED)
                throw new ConflictException('You are already friends with this user');

            if (existing.status === FriendshipStatus.PENDING)
            {
                if (existing.requesterId === requesterId)
                    throw new ConflictException('Friend request already sent');
                // Demande croisée mutuelle : auto-acceptation immédiate
                existing.status = FriendshipStatus.ACCEPTED;
                return toSummary(await manager.save(Friendship, existing));
            }

            if (existing.status === FriendshipStatus.REJECTED)
            {
                if (existing.requesterId === requesterId)
                {
                    const elapsed = Date.now() - existing.updatedAt.getTime();
                    if (elapsed < REJECT_COOLDOWN_MS)
                    {
                        throw new HttpException(
                            'Please wait 24 hours before sending another request to this user',
                            HttpStatus.TOO_MANY_REQUESTS,
                        );
                    }
                    existing.status = FriendshipStatus.PENDING;
                    return toSummary(await manager.save(Friendship, existing));
                }
                // Celui qui avait refusé peut tendre la main sans attendre
                existing.requesterId = requesterId;
                existing.addresseeId = addresseeId;
                existing.status = FriendshipStatus.PENDING;
                return toSummary(await manager.save(Friendship, existing));
            }

            throw new ForbiddenException('Cannot send a friend request to this user');
        });
    }

    // Accepte une demande d'ami (destinataire uniquement, état PENDING uniquement)
    async acceptRequest(requestId: string, currentUserId: string): Promise<FriendshipSummary>
    {
        return this.dataSource.transaction(async (manager) =>
        {
            const row = await manager
                .createQueryBuilder(Friendship, 'f')
                .setLock('pessimistic_write')
                .where('f.id = :id', { id: requestId })
                .getOne();

            if (!row)
                throw new NotFoundException('Friend request not found');
            if (row.requesterId === currentUserId)
                throw new ForbiddenException('Only the recipient can accept a friend request');
            if (row.addresseeId !== currentUserId)
                throw new NotFoundException('Friend request not found');
            if (row.status !== FriendshipStatus.PENDING)
                throw new ConflictException('Friend request is no longer pending');

            const blocks = await this.findBlocksBetweenInTx(manager, row.requesterId, row.addresseeId);
            if (blocks.length > 0)
                throw new NotFoundException('Friend request not found');

            row.status = FriendshipStatus.ACCEPTED;
            return toSummary(await manager.save(Friendship, row));
        });
    }

    // Refuse une demande d'ami (destinataire uniquement, déclenche le cooldown 24h pour l'émetteur)
    async rejectRequest(requestId: string, currentUserId: string): Promise<FriendshipSummary>
    {
        return this.dataSource.transaction(async (manager) =>
        {
            const row = await manager
                .createQueryBuilder(Friendship, 'f')
                .setLock('pessimistic_write')
                .where('f.id = :id', { id: requestId })
                .getOne();

            if (!row)
                throw new NotFoundException('Friend request not found');
            if (row.requesterId === currentUserId)
                throw new ForbiddenException('Only the recipient can reject a friend request');
            if (row.addresseeId !== currentUserId)
                throw new NotFoundException('Friend request not found');
            if (row.status !== FriendshipStatus.PENDING)
                throw new ConflictException('Friend request is no longer pending');

            row.status = FriendshipStatus.REJECTED;
            return toSummary(await manager.save(Friendship, row));
        });
    }

    // Retire un ami ACCEPTED ou annule SA PROPRE demande PENDING (jamais REJECTED ni user_blocks !)
    async removeFriend(currentUserId: string, friendId: string): Promise<void>
    {
        this.assertNotSelf(currentUserId, friendId, 'Cannot remove yourself');

        await this.dataSource.transaction(async (manager) =>
        {
            await this.lockUserPair(manager, currentUserId, friendId);
            const existing = await this.findRelationshipInTx(manager, currentUserId, friendId);
            if (!existing)
                throw new NotFoundException('Friendship not found');

            const isAccepted = existing.status === FriendshipStatus.ACCEPTED;
            const isOwnPending = existing.status === FriendshipStatus.PENDING
                && existing.requesterId === currentUserId;

            if (!isAccepted && !isOwnPending)
                throw new NotFoundException('Friendship not found');

            await manager.delete(Friendship, existing.id);
        });
    }

    // Blocage indépendant (user_blocks) : idempotent, ne peut jamais écraser le blocage adverse
    // et conserve un REJECTED actif contre le bloqueur (empêche le contournement du cooldown 24h)
    async blockUser(blockerId: string, blockedId: string): Promise<void>
    {
        this.assertNotSelf(blockerId, blockedId, 'Cannot block yourself');

        await this.dataSource.transaction(async (manager) =>
        {
            const users = await this.lockUserPair(manager, blockerId, blockedId);
            const target = users.find((u) => u.id === blockedId);
            if (!target)
                throw new NotFoundException('User not found');

            const alreadyBlocked = await manager.findOne(UserBlock, {
                where: { blockerId, blockedId },
                select: { id: true },
            });
            if (!alreadyBlocked)
            {
                await manager.save(
                    UserBlock,
                    manager.create(UserBlock, { blockerId, blockedId }),
                );
            }

            const existing = await this.findRelationshipInTx(manager, blockerId, blockedId);
            if (!existing)
                return;

            const isActiveRejectionAgainstBlocker = existing.status === FriendshipStatus.REJECTED
                && existing.requesterId === blockerId
                && Date.now() - existing.updatedAt.getTime() < REJECT_COOLDOWN_MS;

            if (!isActiveRejectionAgainstBlocker)
                await manager.delete(Friendship, existing.id);
        });
    }

    // Supprime UNIQUEMENT son propre blocage (jamais celui posé par l'autre utilisateur)
    async unblockUser(blockerId: string, blockedId: string): Promise<void>
    {
        this.assertNotSelf(blockerId, blockedId, 'Cannot unblock yourself');

        const result = await this.blockRepo.delete({ blockerId, blockedId });
        if (!result.affected)
            throw new NotFoundException('User is not blocked');
    }

    async isBlockedBetween(userAId: string, userBId: string): Promise<boolean>
    {
        if (userAId === userBId)
            return false;
        const count = await this.blockRepo.count({
            where: [
                { blockerId: userAId, blockedId: userBId },
                { blockerId: userBId, blockedId: userAId },
            ],
        });
        return count > 0;
    }

    // Appelée par UsersService pour autoriser ou non l'affichage de friendsInfo (V.1)
    async areFriends(userAId: string, userBId: string): Promise<boolean>
    {
        if (userAId === userBId)
            return false;
        if (await this.isBlockedBetween(userAId, userBId))
            return false;
        const count = await this.friendshipRepo.count({
            where: [
                { requesterId: userAId, addresseeId: userBId, status: FriendshipStatus.ACCEPTED },
                { requesterId: userBId, addresseeId: userAId, status: FriendshipStatus.ACCEPTED },
            ],
        });
        return count > 0;
    }

    // Liste des amis acceptés (allowlist niveau 'friend' : inclut friendsInfo, jamais email/privateInfo)
    async listFriends(userId: string): Promise<ProfileResponse[]>
    {
        const rows = await this.friendshipRepo.find({
            where: [
                { requesterId: userId, status: FriendshipStatus.ACCEPTED },
                { addresseeId: userId, status: FriendshipStatus.ACCEPTED },
            ],
            relations: { requester: true, addressee: true },
        });

        const blocks = await this.blockRepo.find({
            where: [{ blockerId: userId }, { blockedId: userId }],
            select: { blockerId: true, blockedId: true },
        });
        const blockedIds = new Set<string>();
        blocks.forEach((b) =>
        {
            if (b.blockerId === userId)
                blockedIds.add(b.blockedId);
            else
                blockedIds.add(b.blockerId);
        });

        return rows
            .map((row) =>
            {
                if (row.requesterId === userId)
                    return row.addressee;
                return row.requester;
            })
            .filter((other) => !blockedIds.has(other.id))
            .map((other) => toProfileResponse(other, 'friend'))
            .sort((a, b) => a.username.localeCompare(b.username));
    }

    // Demandes reçues en attente (allowlist 'public' uniquement tant que non accepté !)
    async listIncomingRequests(userId: string): Promise<FriendRequestItem[]>
    {
        const rows = await this.friendshipRepo.find({
            where: { addresseeId: userId, status: FriendshipStatus.PENDING },
            relations: { requester: true },
            order: { createdAt: 'DESC' },
        });
        return rows.map((row) => ({
            id: row.id,
            createdAt: row.createdAt,
            user: toProfileResponse(row.requester, 'public'),
        }));
    }

    // Demandes envoyées en attente (allowlist 'public')
    async listOutgoingRequests(userId: string): Promise<FriendRequestItem[]>
    {
        const rows = await this.friendshipRepo.find({
            where: { requesterId: userId, status: FriendshipStatus.PENDING },
            relations: { addressee: true },
            order: { createdAt: 'DESC' },
        });
        return rows.map((row) => ({
            id: row.id,
            createdAt: row.createdAt,
            user: toProfileResponse(row.addressee, 'public'),
        }));
    }

    // Utilisateurs que J'AI bloqués (strict minimum pour l'écran de déblocage)
    async listBlockedUsers(userId: string): Promise<BlockedUserItem[]>
    {
        const rows = await this.blockRepo.find({
            where: { blockerId: userId },
            relations: { blocked: true },
            order: { createdAt: 'DESC' },
        });
        return rows.map((row) => ({
            id: row.blocked.id,
            username: row.blocked.username,
            displayName: row.blocked.displayName,
            avatarUrl: row.blocked.avatarUrl,
            blockedAt: row.createdAt,
        }));
    }
}

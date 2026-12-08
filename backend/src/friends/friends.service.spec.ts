/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   friends.service.spec.ts                            :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: adnen <adnen@student.42.fr>                +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/03 03:56:07 by adnen             #+#    #+#             */
/*   Updated: 2026/12/08 05:22:00 by adnen            ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import { BadRequestException, NotFoundException } from '@nestjs/common';
import { type DataSource, type Repository } from 'typeorm';
import { vi } from 'vitest';
import { type Friendship } from './entities/friendship.entity.js';
import { type UserBlock } from './entities/user-block.entity.js';
import { FriendsService } from './friends.service.js';

describe('FriendsService', () =>
{
    const friendshipCount = vi.fn();
    const blockCount = vi.fn();
    const blockDelete = vi.fn();

    const friendshipRepo = {
        count: friendshipCount,
        find: vi.fn(),
    } as unknown as Repository<Friendship>;

    const blockRepo = {
        count: blockCount,
        delete: blockDelete,
        find: vi.fn(),
    } as unknown as Repository<UserBlock>;

    const dataSource = {
        transaction: vi.fn(),
    } as unknown as DataSource;

    const service = new FriendsService(friendshipRepo, blockRepo, dataSource);

    beforeEach(() =>
    {
        vi.clearAllMocks();
    });

    it('rejects self friend actions with 400 BadRequestException', async () =>
    {
        await expect(service.sendRequest('u1', 'u1')).rejects.toThrow(BadRequestException);
        await expect(service.removeFriend('u1', 'u1')).rejects.toThrow(BadRequestException);
        await expect(service.blockUser('u1', 'u1')).rejects.toThrow(BadRequestException);
        await expect(service.unblockUser('u1', 'u1')).rejects.toThrow(BadRequestException);
    });

    it('returns false for self areFriends and isBlockedBetween without hitting DB', async () =>
    {
        expect(await service.isBlockedBetween('u1', 'u1')).toBe(false);
        expect(await service.areFriends('u1', 'u1')).toBe(false);
    });

    it('returns false for areFriends when a block exists between users', async () =>
    {
        blockCount.mockResolvedValueOnce(1);
        expect(await service.areFriends('u1', 'u2')).toBe(false);
        expect(friendshipCount).not.toHaveBeenCalled();
    });

    it('throws 404 when unblocking a user that is not blocked by caller', async () =>
    {
        blockDelete.mockResolvedValueOnce({ affected: 0, raw: [] });
        await expect(service.unblockUser('u1', 'u2')).rejects.toThrow(NotFoundException);
    });
});

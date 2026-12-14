/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   friends.controller.ts                              :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: adnen <adnen@student.42.fr>                +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/03 03:56:16 by adnen             #+#    #+#             */
/*   Updated: 2026/12/08 05:18:00 by adnen            ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import {
    Controller,
    Delete,
    Get,
    Header,
    HttpCode,
    HttpStatus,
    Param,
    ParseUUIDPipe,
    Patch,
    Post,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { type AuthUser, CurrentUser } from '../common/decorators/current-user.decorator.js';
import { RateLimit } from '../common/decorators/rate-limit.decorator.js';
import { FriendsService } from './friends.service.js';

@ApiTags('Friends')
@ApiBearerAuth('access-token')
@Controller('friends')
export class FriendsController
{
    constructor(private readonly friendsService: FriendsService) {}

    @Get()
    @RateLimit(60, 60)
    @Header('Cache-Control', 'no-store')
    @ApiOperation({ summary: 'List accepted friends of current user' })
    list(@CurrentUser() user: AuthUser)
    {
        return this.friendsService.listFriends(user.id);
    }

    @Get('requests/incoming')
    @RateLimit(60, 60)
    @Header('Cache-Control', 'no-store')
    @ApiOperation({ summary: 'List incoming pending friend requests' })
    listIncoming(@CurrentUser() user: AuthUser)
    {
        return this.friendsService.listIncomingRequests(user.id);
    }

    @Get('requests/outgoing')
    @RateLimit(60, 60)
    @Header('Cache-Control', 'no-store')
    @ApiOperation({ summary: 'List outgoing pending friend requests' })
    listOutgoing(@CurrentUser() user: AuthUser)
    {
        return this.friendsService.listOutgoingRequests(user.id);
    }

    @Get('blocked')
    @RateLimit(60, 60)
    @Header('Cache-Control', 'no-store')
    @ApiOperation({ summary: 'List users blocked by current user' })
    listBlocked(@CurrentUser() user: AuthUser)
    {
        return this.friendsService.listBlockedUsers(user.id);
    }

    @Post('requests/:userId')
    @RateLimit(15, 60)
    @ApiOperation({ summary: 'Send a friend request (auto-accepts if reciprocal)' })
    sendRequest(@CurrentUser() user: AuthUser, @Param('userId', ParseUUIDPipe) userId: string)
    {
        return this.friendsService.sendRequest(user.id, userId);
    }

    @Patch('requests/:id/accept')
    @RateLimit(30, 60)
    @ApiOperation({ summary: 'Accept a received friend request' })
    acceptRequest(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string)
    {
        return this.friendsService.acceptRequest(id, user.id);
    }

    @Patch('requests/:id/reject')
    @RateLimit(30, 60)
    @ApiOperation({ summary: 'Reject a received friend request (starts 24h cooldown)' })
    rejectRequest(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string)
    {
        return this.friendsService.rejectRequest(id, user.id);
    }

    @Post('block/:userId')
    @RateLimit(20, 60)
    @HttpCode(HttpStatus.NO_CONTENT)
    @ApiOperation({ summary: 'Block a user independently' })
    blockUser(@CurrentUser() user: AuthUser, @Param('userId', ParseUUIDPipe) userId: string)
    {
        return this.friendsService.blockUser(user.id, userId);
    }

    @Delete('block/:userId')
    @RateLimit(20, 60)
    @HttpCode(HttpStatus.NO_CONTENT)
    @ApiOperation({ summary: 'Unblock a user you previously blocked' })
    unblockUser(@CurrentUser() user: AuthUser, @Param('userId', ParseUUIDPipe) userId: string)
    {
        return this.friendsService.unblockUser(user.id, userId);
    }

    @Delete(':userId')
    @RateLimit(30, 60)
    @HttpCode(HttpStatus.NO_CONTENT)
    @ApiOperation({ summary: 'Unfriend user or cancel your own pending request' })
    remove(@CurrentUser() user: AuthUser, @Param('userId', ParseUUIDPipe) userId: string)
    {
        return this.friendsService.removeFriend(user.id, userId);
    }
}

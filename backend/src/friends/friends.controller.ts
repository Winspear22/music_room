/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   friends.controller.ts                              :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: adnen <adnen@student.42.fr>                +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/03 03:56:16 by adnen             #+#    #+#             */
/*   Updated: 2026/12/03 06:07:53 by adnen            ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import {
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { type AuthUser, CurrentUser } from '../common/decorators/current-user.decorator.js';
import { FriendsService } from './friends.service.js';

@ApiTags('Friends')
@ApiBearerAuth('access-token')
@Controller('friends')
export class FriendsController
{
    constructor(private readonly friendsService: FriendsService) {}
    
    @Get()
    @ApiOperation({ summary: 'List accepted friends of current user' })
    list(@CurrentUser() user: AuthUser)
    {
        return this.friendsService.listFriends(user.id);
    }

    @Post('requests/:userId')
    @ApiOperation({ summary: 'Send a friend request'})
    sendRequest(@CurrentUser() user: AuthUser, @Param('userId', ParseUUIDPipe) userId: string)
    {
        return this.friendsService.sendRequest(user.id, userId);
    }

    @Patch('requests/:id/accept')
    @ApiOperation({ summary: 'Accept a friend request'})
    acceptRequest(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string)
    {
        return this.friendsService.acceptRequest(id, user.id);
    }

    @Patch('requests/:id/reject')
    @ApiOperation({ summary: 'Reject a friend request'})
    rejectRequest(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string)
    {
        return this.friendsService.rejectRequest(id, user.id);
    }

    @Delete(':userId')
    @HttpCode(HttpStatus.NO_CONTENT) // NO CONTENT car l'erreur 204 signifie que la requete a été traitée avec succès mais aucune information n'est retournée (on renvoie void)
    @ApiOperation({ summary: 'Unfriend user'})
    remove(@CurrentUser() user: AuthUser, @Param('userId', ParseUUIDPipe) userId: string)
    {
        return this.friendsService.removeFriend(user.id, userId);
    }

    @Post('block/:userId')
    @HttpCode(HttpStatus.NO_CONTENT) 
    @ApiOperation({ summary: 'Block a user' })
    blockUser(@CurrentUser() user: AuthUser, @Param('userId', ParseUUIDPipe) userId: string)
    {
        return this.friendsService.blockUser(user.id, userId);
    }

    @Delete('block/:userId')
    @HttpCode(HttpStatus.NO_CONTENT)
    @ApiOperation({ summary: 'Unblock a user' })
    unblockUser(@CurrentUser() user: AuthUser, @Param('userId', ParseUUIDPipe) userId: string)
    {
        return this.friendsService.unblockUser(user.id, userId);
    }
}
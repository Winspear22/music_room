/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   users.controller.ts                                :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: adnen <adnen@student.42.fr>                +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/03 07:11:15 by adnen             #+#    #+#             */
/*   Updated: 2026/12/06 03:00:46 by adnen            ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import { Body, Controller, Get, Param, ParseUUIDPipe, Patch } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { type AuthUser, CurrentUser } from '../common/decorators/current-user.decorator.js';
import { UpdateProfileDto } from './dto/update-profile.dto.js';
import { UsersService } from './users.service.js';

@ApiTags('Users')
@ApiBearerAuth('access-token')
@Controller('users')
export class UsersController
{
    constructor(private readonly usersService: UsersService) {}

    // IMPORTANT : toujours déclarer @Get('me') AVANT @Get(':id')
    @Get('me')
    @ApiOperation({ summary: 'Get full profile of authenticated user (all 4 visibility levels)' })
    getMe(@CurrentUser() user: AuthUser)
    {
        return this.usersService.getMyProfile(user.id);
    }
    
    @Patch('me')
    @ApiOperation({ summary: 'Update profile (public, friends, private, music preferences)' })
    updateMe(@CurrentUser() user: AuthUser, @Body() dto: UpdateProfileDto)
    {
        return this.usersService.updateMyProfile(user.id, dto);
    }
    
    @Get(':id')
    @ApiOperation({ summary: 'View another user profile (filtered by relation: self / friend / public)' })
    getById(
        @Param('id', ParseUUIDPipe) id: string,
        @CurrentUser() viewer: AuthUser,
    )
    {
        return this.usersService.getProfileForViewer(id, viewer.id);
    }
}
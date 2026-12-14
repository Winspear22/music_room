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

import { Body, Controller, Get, Header, Param, ParseUUIDPipe, Patch, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { type AuthUser, CurrentUser } from '../common/decorators/current-user.decorator.js';
import { RateLimit } from '../common/decorators/rate-limit.decorator.js';
import { UpdateProfileDto } from './dto/update-profile.dto.js';
import { UsersService } from './users.service.js';

@ApiTags('Users')
@ApiBearerAuth('access-token')
@Controller('users')
export class UsersController
{
    constructor(private readonly usersService: UsersService) {}

    // IMPORTANT : toujours déclarer @Get('me') et @Get('search') AVANT @Get(':id')
    @Get('me')
    @Header('Cache-Control', 'no-store')
    @ApiOperation({ summary: 'Get full profile of authenticated user (all 4 visibility levels)' })
    getMe(@CurrentUser() user: AuthUser)
    {
        return this.usersService.getMyProfile(user.id);
    }

    @Get('search')
    @RateLimit(30, 60)
    @Header('Cache-Control', 'no-store')
    @ApiQuery({ name: 'q', required: true, description: 'Username or display name (2-50 chars)' })
    @ApiOperation({ summary: 'Search verified, non-blocked users by username or display name' })
    search(@Query('q') query: unknown, @CurrentUser() viewer: AuthUser)
    {
        return this.usersService.searchUsers(query, viewer.id);
    }
    
    @Patch('me')
    @RateLimit(30, 60)
    @Header('Cache-Control', 'no-store')
    @ApiOperation({ summary: 'Update profile (public, friends, private, music preferences)' })
    updateMe(@CurrentUser() user: AuthUser, @Body() dto: UpdateProfileDto)
    {
        return this.usersService.updateMyProfile(user.id, dto);
    }

    @Get(':id')
    @RateLimit(60, 60)
    @Header('Cache-Control', 'no-store')
    @ApiOperation({ summary: 'View another user profile (filtered by relation: self / friend / public)' })
    getById(
        @Param('id', ParseUUIDPipe) id: string,
        @CurrentUser() viewer: AuthUser,
    )
    {
        return this.usersService.getProfileForViewer(id, viewer.id);
    }
}
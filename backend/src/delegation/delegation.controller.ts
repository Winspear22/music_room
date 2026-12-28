import { Body, Controller, Delete, Get, Header, HttpCode, HttpStatus, Param, ParseUUIDPipe, Post, Put } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { type AuthUser, CurrentUser } from '../common/decorators/current-user.decorator.js';
import { RateLimit } from '../common/decorators/rate-limit.decorator.js';
import { PlayerCommandDto, RegisterDeviceDto } from './dto/delegation.dto.js';
import { DelegationService } from './delegation.service.js';

@ApiTags('Devices & delegation')
@ApiBearerAuth('access-token')
@Controller()
export class DelegationController
{
    constructor(private readonly svc: DelegationService) {}

    @Post('devices')
    @RateLimit(20, 60)
    @ApiOperation({ summary: 'Link a device to my account' })
    register(@CurrentUser() u: AuthUser, @Body() dto: RegisterDeviceDto)
    {
        return this.svc.registerDevice(u.id, dto);
    }

    @Get('devices')
    @RateLimit(60, 60)
    @Header('Cache-Control', 'no-store')
    @ApiOperation({ summary: 'List my devices' })
    devices(@CurrentUser() u: AuthUser)
    {
        return this.svc.listDevices(u.id);
    }

    @Delete('devices/:id')
    @HttpCode(HttpStatus.NO_CONTENT)
    @RateLimit(30, 60)
    @ApiOperation({ summary: 'Unlink a device' })
    removeDevice(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string)
    {
        return this.svc.removeDevice(u.id, id);
    }

    @Get('delegations')
    @RateLimit(60, 60)
    @Header('Cache-Control', 'no-store')
    @ApiOperation({ summary: 'Who I delegated to (granted) and who delegated to me (received)' })
    delegations(@CurrentUser() u: AuthUser)
    {
        return this.svc.listDelegations(u.id);
    }

    @Put('delegations/:friendId')
    @RateLimit(30, 60)
    @ApiOperation({ summary: 'Let a friend control my player and play on their devices' })
    grant(@CurrentUser() u: AuthUser, @Param('friendId', ParseUUIDPipe) friendId: string)
    {
        return this.svc.grant(u.id, friendId);
    }

    @Delete('delegations/:ownerId/:delegateId')
    @HttpCode(HttpStatus.NO_CONTENT)
    @RateLimit(30, 60)
    @ApiOperation({ summary: 'Owner revokes a delegate, or the delegate gives it up' })
    revoke(
        @CurrentUser() u: AuthUser,
        @Param('ownerId', ParseUUIDPipe) ownerId: string,
        @Param('delegateId', ParseUUIDPipe) delegateId: string,
    )
    {
        return this.svc.revoke(u.id, ownerId, delegateId);
    }

    @Get('players/:ownerId')
    @RateLimit(240, 60)
    @Header('Cache-Control', 'no-store')
    @ApiOperation({ summary: 'Player state (poll "revision"); devices play when activeDeviceId is theirs' })
    session(@CurrentUser() u: AuthUser, @Param('ownerId', ParseUUIDPipe) ownerId: string)
    {
        return this.svc.getSession(u.id, ownerId);
    }

    @Post('players/:ownerId/commands')
    @HttpCode(HttpStatus.OK)
    @RateLimit(120, 60)
    @ApiOperation({ summary: 'Owner or delegate: PLAY, PAUSE, NEXT, PREVIOUS, SEEK, LOAD, SET_DEVICE' })
    command(@CurrentUser() u: AuthUser, @Param('ownerId', ParseUUIDPipe) ownerId: string, @Body() dto: PlayerCommandDto)
    {
        return this.svc.command(u.id, ownerId, dto);
    }
}

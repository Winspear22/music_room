import {
    Body,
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
    Put,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { type AuthUser, CurrentUser } from '../common/decorators/current-user.decorator.js';
import { RateLimit } from '../common/decorators/rate-limit.decorator.js';
import {
    AddTrackDto,
    CreatePlaylistDto,
    MoveTrackDto,
    SetCollaboratorDto,
    UpdatePlaylistDto,
} from './dto/playlist.dto.js';
import { PlaylistsService } from './playlists.service.js';

@ApiTags('Playlists')
@ApiBearerAuth('access-token')
@Controller('playlists')
export class PlaylistsController
{
    constructor(private readonly playlists: PlaylistsService) {}

    @Post()
    @RateLimit(20, 60)
    @ApiOperation({ summary: 'Create a playlist (private by default)' })
    create(@CurrentUser() user: AuthUser, @Body() dto: CreatePlaylistDto)
    {
        return this.playlists.create(user.id, dto);
    }

    @Get()
    @RateLimit(120, 60)
    @Header('Cache-Control', 'no-store')
    @ApiOperation({ summary: 'List my playlists, those shared with me and public ones' })
    list(@CurrentUser() user: AuthUser)
    {
        return this.playlists.list(user.id);
    }

    @Get(':id')
    @RateLimit(240, 60)
    @Header('Cache-Control', 'no-store')
    @ApiOperation({ summary: 'Playlist with ordered tracks, my role and version (poll to follow edits)' })
    get(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string)
    {
        return this.playlists.get(id, user.id);
    }

    @Patch(':id')
    @RateLimit(30, 60)
    @ApiOperation({ summary: 'Owner: rename or change visibility (PUBLIC / PRIVATE)' })
    update(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdatePlaylistDto)
    {
        return this.playlists.update(id, user.id, dto);
    }

    @Delete(':id')
    @HttpCode(HttpStatus.NO_CONTENT)
    @RateLimit(20, 60)
    @ApiOperation({ summary: 'Owner: delete playlist' })
    remove(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string)
    {
        return this.playlists.remove(id, user.id);
    }

    @Post(':id/tracks')
    @RateLimit(120, 60)
    @ApiOperation({ summary: 'Owner/editor: append a track (safe under concurrent edits)' })
    addTrack(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: AddTrackDto)
    {
        return this.playlists.addTrack(id, user.id, dto);
    }

    @Patch(':id/tracks/:trackId')
    @RateLimit(120, 60)
    @ApiOperation({ summary: 'Owner/editor: move a track to a new position' })
    moveTrack(
        @CurrentUser() user: AuthUser,
        @Param('id', ParseUUIDPipe) id: string,
        @Param('trackId', ParseUUIDPipe) trackId: string,
        @Body() dto: MoveTrackDto,
    )
    {
        return this.playlists.moveTrack(id, trackId, user.id, dto.position);
    }

    @Delete(':id/tracks/:trackId')
    @HttpCode(HttpStatus.NO_CONTENT)
    @RateLimit(120, 60)
    @ApiOperation({ summary: 'Owner/editor: remove a track' })
    removeTrack(
        @CurrentUser() user: AuthUser,
        @Param('id', ParseUUIDPipe) id: string,
        @Param('trackId', ParseUUIDPipe) trackId: string,
    )
    {
        return this.playlists.removeTrack(id, trackId, user.id);
    }

    @Put(':id/collaborators')
    @RateLimit(30, 60)
    @ApiOperation({ summary: 'Owner: invite a user or change their right (EDITOR / VIEWER)' })
    setCollaborator(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: SetCollaboratorDto)
    {
        return this.playlists.setCollaborator(id, user.id, dto);
    }

    @Delete(':id/collaborators/:userId')
    @HttpCode(HttpStatus.NO_CONTENT)
    @RateLimit(30, 60)
    @ApiOperation({ summary: 'Owner removes a collaborator, or a collaborator leaves' })
    removeCollaborator(
        @CurrentUser() user: AuthUser,
        @Param('id', ParseUUIDPipe) id: string,
        @Param('userId', ParseUUIDPipe) userId: string,
    )
    {
        return this.playlists.removeCollaborator(id, user.id, userId);
    }
}

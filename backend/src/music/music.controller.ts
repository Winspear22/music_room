import { Controller, Get, Header, Param, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { IsString, Length } from 'class-validator';
import { RateLimit } from '../common/decorators/rate-limit.decorator.js';
import { MusicService } from './music.service.js';

class SearchQueryDto
{
    @IsString() @Length(1, 100)
    q!: string;
}

class TrackParamDto
{
    @IsString() @Length(1, 20)
    id!: string;
}

@ApiTags('Music')
@ApiBearerAuth('access-token')
@Controller('music')
export class MusicController
{
    constructor(private readonly music: MusicService) {}

    @Get('search')
    @RateLimit(30, 60)
    @Header('Cache-Control', 'no-store')
    @ApiOperation({ summary: 'Search tracks on Deezer (proxied)' })
    search(@Query() query: SearchQueryDto)
    {
        return this.music.search(query.q);
    }

    @Get('deezer/:id')
    @RateLimit(60, 60)
    @Header('Cache-Control', 'no-store')
    @ApiOperation({ summary: 'One Deezer track with a fresh 30s preview URL' })
    track(@Param() p: TrackParamDto)
    {
        return this.music.getTrack(p.id);
    }
}

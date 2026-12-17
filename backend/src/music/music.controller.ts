import { BadRequestException, Controller, Get, Header, Param, type PipeTransform, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiParam, ApiTags } from '@nestjs/swagger';
import { RateLimit } from '../common/decorators/rate-limit.decorator.js';
import { DEEZER_ID_PATTERN } from './deezer/deezer.constants.js';
import { SearchMusicQueryDto } from './dto/search-music.dto.js';
import { MusicService } from './music.service.js';

// Rejette tout identifiant non numérique AVANT d'atteindre le fournisseur (anti-injection de chemin)
export class ProviderIdPipe implements PipeTransform<unknown, string>
{
    transform(value: unknown): string
    {
        if (typeof value !== 'string' || !DEEZER_ID_PATTERN.test(value))
            throw new BadRequestException('Invalid music identifier');
        return value;
    }
}

@ApiTags('Music')
@ApiBearerAuth('access-token')
@Controller('music')
export class MusicController
{
    constructor(private readonly music: MusicService) {}

    @Get('capabilities')
    @RateLimit(60, 60)
    @ApiOperation({ summary: 'Capacités réellement disponibles chez le fournisseur musical' })
    capabilities()
    {
        return this.music.capabilities();
    }

    @Get('search')
    @RateLimit(30, 60)
    @Header('Cache-Control', 'private, max-age=60')
    @ApiOperation({ summary: 'Rechercher des pistes, artistes ou albums (paginé)' })
    search(@Query() query: SearchMusicQueryDto)
    {
        return this.music.search({ q: query.q, type: query.type, field: query.field, index: query.index, limit: query.limit });
    }

    @Get('tracks/:id')
    @RateLimit(120, 60)
    @ApiParam({ name: 'id', description: 'Identifiant Deezer de la piste' })
    @ApiOperation({ summary: 'Métadonnées normalisées d\'une piste' })
    getTrack(@Param('id', ProviderIdPipe) id: string)
    {
        return this.music.getTrack(id);
    }

    @Get('tracks/:id/preview')
    @RateLimit(60, 60)
    @Header('Cache-Control', 'no-store')
    @ApiOperation({ summary: 'URL d\'extrait autorisée (30 s) si disponible ; aucun audio relayé' })
    getPreview(@Param('id', ProviderIdPipe) id: string)
    {
        return this.music.getPreview(id);
    }

    @Get('artists/:id')
    @RateLimit(120, 60)
    @ApiOperation({ summary: 'Métadonnées normalisées d\'un artiste' })
    getArtist(@Param('id', ProviderIdPipe) id: string)
    {
        return this.music.getArtist(id);
    }

    @Get('albums/:id')
    @RateLimit(120, 60)
    @ApiOperation({ summary: 'Métadonnées normalisées d\'un album et de ses pistes' })
    getAlbum(@Param('id', ProviderIdPipe) id: string)
    {
        return this.music.getAlbum(id);
    }
}

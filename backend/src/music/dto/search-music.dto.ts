import { ApiPropertyOptional, ApiProperty } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, Length, Matches, Max, Min } from 'class-validator';
import { type SearchField, type SearchType } from '../music-provider.types.js';

export const SEARCH_TYPES: SearchType[] = ['track', 'artist', 'album'];
export const SEARCH_FIELDS: SearchField[] = ['any', 'title', 'artist', 'album'];
export const MAX_SEARCH_LIMIT = 50;
// Deezer limite la profondeur de pagination ; on borne aussi pour éviter le scraping par notre API
export const MAX_SEARCH_INDEX = 1000;

export class SearchMusicQueryDto
{
    @ApiProperty({ description: 'Texte recherché', minLength: 1, maxLength: 100 })
    @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
    @IsString()
    @Length(1, 100)
    // Pas de caractères de contrôle
    @Matches(/^[^\p{Cc}]+$/u, { message: 'q contains invalid characters' })
    q!: string;

    @ApiPropertyOptional({ enum: SEARCH_TYPES, default: 'track' })
    @IsOptional()
    @IsIn(SEARCH_TYPES)
    type: SearchType = 'track';

    @ApiPropertyOptional({ enum: SEARCH_FIELDS, default: 'any', description: 'Champ ciblé (pistes uniquement)' })
    @IsOptional()
    @IsIn(SEARCH_FIELDS)
    field: SearchField = 'any';

    @ApiPropertyOptional({ default: 0, minimum: 0, maximum: MAX_SEARCH_INDEX })
    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(0)
    @Max(MAX_SEARCH_INDEX)
    index = 0;

    @ApiPropertyOptional({ default: 20, minimum: 1, maximum: MAX_SEARCH_LIMIT })
    @IsOptional()
    @Type(() => Number)
    @IsInt()
    @Min(1)
    @Max(MAX_SEARCH_LIMIT)
    limit = 20;
}

import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsInt, IsOptional, IsString, IsUUID, Length, Max, Min } from 'class-validator';
import { CollaboratorRole } from '../entities/playlist-collaborator.entity.js';
import { PlaylistVisibility } from '../entities/playlist.entity.js';

export class CreatePlaylistDto
{
    @ApiProperty({ maxLength: 100 })
    @IsString() @Length(1, 100)
    name!: string;

    @ApiPropertyOptional({ maxLength: 500 })
    @IsOptional() @IsString() @Length(0, 500)
    description?: string;

    @ApiPropertyOptional({ enum: PlaylistVisibility, default: PlaylistVisibility.PRIVATE })
    @IsOptional() @IsEnum(PlaylistVisibility)
    visibility?: PlaylistVisibility;
}

export class UpdatePlaylistDto
{
    @ApiPropertyOptional()
    @IsOptional() @IsString() @Length(1, 100)
    name?: string;

    @ApiPropertyOptional()
    @IsOptional() @IsString() @Length(0, 500)
    description?: string;

    @ApiPropertyOptional({ enum: PlaylistVisibility })
    @IsOptional() @IsEnum(PlaylistVisibility)
    visibility?: PlaylistVisibility;
}

export class AddTrackDto
{
    @ApiProperty({ example: 'deezer' })
    @IsString() @Length(1, 30)
    provider!: string;

    @ApiProperty({ example: '3135556' })
    @IsString() @Length(1, 100)
    externalId!: string;

    @ApiProperty()
    @IsString() @Length(1, 200)
    title!: string;

    @ApiPropertyOptional()
    @IsOptional() @IsString() @Length(1, 200)
    artist?: string;

    @ApiPropertyOptional()
    @IsOptional() @IsInt() @Min(0) @Max(86400)
    durationSec?: number;
}

export class MoveTrackDto
{
    @ApiProperty({ description: 'New 0-based position (clamped to the playlist length)' })
    @IsInt() @Min(0)
    position!: number;
}

export class SetCollaboratorDto
{
    @ApiProperty()
    @IsUUID()
    userId!: string;

    @ApiProperty({ enum: CollaboratorRole })
    @IsEnum(CollaboratorRole)
    role!: CollaboratorRole;
}

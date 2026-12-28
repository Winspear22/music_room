import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsInt, IsOptional, IsString, IsUUID, Length, Max, Min } from 'class-validator';

export class RegisterDeviceDto
{
    @ApiProperty() @IsString() @Length(1, 80)
    name!: string;

    @ApiProperty({ example: 'android' }) @IsString() @Length(1, 20)
    platform!: string;
}

export enum PlayerAction
{
    PLAY = 'PLAY',
    PAUSE = 'PAUSE',
    NEXT = 'NEXT',
    PREVIOUS = 'PREVIOUS',
    SEEK = 'SEEK',
    LOAD = 'LOAD',
    SET_DEVICE = 'SET_DEVICE',
}

export class PlayerCommandDto
{
    @ApiProperty({ enum: PlayerAction }) @IsEnum(PlayerAction)
    action!: PlayerAction;

    @ApiPropertyOptional({ description: 'SEEK: position in ms' })
    @IsOptional() @IsInt() @Min(0) @Max(86_400_000)
    positionMs?: number;

    @ApiPropertyOptional({ description: 'LOAD: playlist to play' })
    @IsOptional() @IsUUID()
    playlistId?: string;

    @ApiPropertyOptional({ description: 'SET_DEVICE: device that must play the sound' })
    @IsOptional() @IsUUID()
    deviceId?: string;
}

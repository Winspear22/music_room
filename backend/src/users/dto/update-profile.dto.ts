/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   update-profile.dto.ts                              :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: adnen <adnen@student.42.fr>                +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/03 07:12:27 by adnen             #+#    #+#             */
/*   Updated: 2026/12/06 02:54:52 by adnen            ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsOptional,
  IsString,
  IsUrl,
  MaxLength,
  ValidateNested,
} from 'class-validator';


// infos réservées aux amis
export class FriendsInfoDto
{
    @ApiPropertyOptional({ example: 'Paris' })
    @IsOptional()
    @IsString()
    @MaxLength(100)
    city?: string;

    @ApiPropertyOptional({ example: '1999-05-14' })
    @IsOptional()
    @IsString()
    @MaxLength(20)
    birthDate?: string;

    @ApiPropertyOptional({ example: '@adnen_music' })
    @IsOptional()
    @IsString()
    @MaxLength(60)
    instagramHandle?: string;

    @ApiPropertyOptional({ example: 'Rex Club' })
    @IsOptional()
    @IsString()
    @MaxLength(120)
    favoriteVenue?: string;
}

// infos strictement privées (utilisateur uniquement)
export class PrivateInfoDto
{
    @ApiPropertyOptional({ example: '+33600000000' })
    @IsOptional()
    @IsString()
    @MaxLength(30)
    phoneNumber?: string;

    @ApiPropertyOptional({ example: '96 Bd Bessières, Paris' })
    @IsOptional()
    @IsString()
    @MaxLength(200)
    personalAddress?: string;
}

// préférences musicales
export class MusicPreferencesDto
{
    @ApiPropertyOptional({ example: ['Techno', 'Jazz', 'Hip-Hop'] })
    @IsOptional()
    @IsArray()
    @ArrayMaxSize(20)
    @IsString({ each: true })
    @MaxLength(40, { each: true })
    genres?: string[];

    @ApiPropertyOptional({ example: ['Daft Punk', 'Miles Davis'] })
    @IsOptional()
    @IsArray()
    @ArrayMaxSize(30)
    @IsString({ each: true })
    @MaxLength(60, { each: true })
    artists?: string[];

    @ApiPropertyOptional({ example: ['Chill', 'Party'] })
    @IsOptional()
    @IsArray()
    @ArrayMaxSize(15)
    @IsString({ each: true })
    @MaxLength(40, { each: true })
    moods?: string[];
}

export class UpdateProfileDto
{
  // --- Niveau 1 (V.1) : Public ---
    @ApiPropertyOptional({ example: 'Adnen' })
    @IsOptional()
    @IsString()
    @MaxLength(120)
    displayName?: string;

    @ApiPropertyOptional({ example: 'https://example.com/avatar.png' })
    @IsOptional()
    @IsUrl({ protocols: ['http', 'https'], require_protocol: true })
    @MaxLength(500)
    avatarUrl?: string;

    @ApiPropertyOptional({ example: 'Fan de musique électronique et de jazz.' })
    @IsOptional()
    @IsString()
    @MaxLength(500)
    bio?: string;

  // --- Niveau 2 : Friends Only    @ValidateNested +  @Type obligatoires !) ---
    @ApiPropertyOptional({ type: FriendsInfoDto })
    @IsOptional()
    @ValidateNested()
    @Type(() => FriendsInfoDto)
    friendsInfo?: FriendsInfoDto;

  // --- Niveau 3 : Private Only ---
    @ApiPropertyOptional({ type: PrivateInfoDto })
    @IsOptional()
    @ValidateNested()
    @Type(() => PrivateInfoDto)
    privateInfo?: PrivateInfoDto;

  // --- Niveau 4 : Music Preferences ---
    @ApiPropertyOptional({ type: MusicPreferencesDto })
    @IsOptional()
    @ValidateNested()
    @Type(() => MusicPreferencesDto)
    musicPreferences?: MusicPreferencesDto;
}
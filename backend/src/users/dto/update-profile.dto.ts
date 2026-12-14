/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   update-profile.dto.ts                              :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: adnen <adnen@student.42.fr>                +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/03 07:12:27 by adnen             #+#    #+#             */
/*   Updated: 2026/12/14 04:30:00 by adnen            ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
    ArrayMaxSize,
    IsArray,
    IsObject,
    IsOptional,
    IsString,
    IsUrl,
    MaxLength,
    registerDecorator,
    ValidateIf,
    ValidateNested,
    type ValidationOptions,
} from 'class-validator';

function trimString({ value }: { value: unknown }): unknown
{
    if (typeof value === 'string')
        return value.trim();
    return value;
}

// Transforme "" en null pour permettre à l'utilisateur de supprimer son avatarUrl
function trimOrNull({ value }: { value: unknown }): unknown
{
    if (typeof value !== 'string')
        return value;
    const trimmed = value.trim();
    if (!trimmed)
        return null;
    return trimmed;
}

function cleanStringArray({ value }: { value: unknown }): unknown
{
    if (!Array.isArray(value))
        return value;
    const seen = new Set<string>();
    const result: unknown[] = [];
    value.forEach((entry) =>
    {
        if (typeof entry !== 'string')
        {
            result.push(entry);
            return;
        }
        const trimmed = entry.trim();
        if (!trimmed)
            return;
        const key = trimmed.toLowerCase();
        if (seen.has(key))
            return;
        seen.add(key);
        result.push(trimmed);
    });
    return result;
}

// Rejette les octets NUL (\0) qui feraient planter PostgreSQL UTF-8 (erreur 22021)
function NoNullBytes(options?: ValidationOptions): PropertyDecorator
{
    return (target: object, propertyName: string | symbol) =>
    {
        registerDecorator({
            name: 'noNullBytes',
            target: target.constructor,
            propertyName: String(propertyName),
            options: {
                message: `${String(propertyName)} contains invalid NUL bytes`,
                ...options,
            },
            validator: {
                validate(value: unknown): boolean
                {
                    if (typeof value !== 'string')
                        return true;
                    return !value.includes('\0');
                },
            },
        });
    };
}

// infos réservées aux amis
export class FriendsInfoDto
{
    @ApiPropertyOptional({ example: 'Paris' })
    @IsOptional()
    @Transform(trimString)
    @IsString()
    @MaxLength(100)
    @NoNullBytes()
    city?: string;

    @ApiPropertyOptional({ example: '1999-05-14' })
    @IsOptional()
    @Transform(trimString)
    @IsString()
    @MaxLength(20)
    @NoNullBytes()
    birthDate?: string;

    @ApiPropertyOptional({ example: '@adnen_music' })
    @IsOptional()
    @Transform(trimString)
    @IsString()
    @MaxLength(60)
    @NoNullBytes()
    instagramHandle?: string;

    @ApiPropertyOptional({ example: 'Rex Club' })
    @IsOptional()
    @Transform(trimString)
    @IsString()
    @MaxLength(120)
    @NoNullBytes()
    favoriteVenue?: string;
}

// infos strictement privées (utilisateur uniquement)
export class PrivateInfoDto
{
    @ApiPropertyOptional({ example: '+33600000000' })
    @IsOptional()
    @Transform(trimString)
    @IsString()
    @MaxLength(30)
    @NoNullBytes()
    phoneNumber?: string;

    @ApiPropertyOptional({ example: '96 Bd Bessières, Paris' })
    @IsOptional()
    @Transform(trimString)
    @IsString()
    @MaxLength(200)
    @NoNullBytes()
    personalAddress?: string;
}

// préférences musicales
export class MusicPreferencesDto
{
    @ApiPropertyOptional({ example: ['Techno', 'Jazz', 'Hip-Hop'] })
    @ValidateIf((_obj, value) => value !== undefined)
    @Transform(cleanStringArray)
    @IsArray()
    @ArrayMaxSize(20)
    @IsString({ each: true })
    @MaxLength(40, { each: true })
    @NoNullBytes({ each: true })
    genres?: string[];

    @ApiPropertyOptional({ example: ['Daft Punk', 'Miles Davis'] })
    @ValidateIf((_obj, value) => value !== undefined)
    @Transform(cleanStringArray)
    @IsArray()
    @ArrayMaxSize(30)
    @IsString({ each: true })
    @MaxLength(60, { each: true })
    @NoNullBytes({ each: true })
    artists?: string[];

    @ApiPropertyOptional({ example: ['Chill', 'Party'] })
    @ValidateIf((_obj, value) => value !== undefined)
    @Transform(cleanStringArray)
    @IsArray()
    @ArrayMaxSize(15)
    @IsString({ each: true })
    @MaxLength(40, { each: true })
    @NoNullBytes({ each: true })
    moods?: string[];
}

export class UpdateProfileDto
{
    // --- Niveau 1 (V.1) : Public ---
    @ApiPropertyOptional({ example: 'Adnen' })
    @IsOptional()
    @Transform(trimString)
    @IsString()
    @MaxLength(120)
    @NoNullBytes()
    displayName?: string;

    @ApiPropertyOptional({ example: 'https://example.com/avatar.png', nullable: true })
    @Transform(trimOrNull)
    @ValidateIf((_obj, value) => value !== undefined && value !== null)
    @IsString()
    @IsUrl({ protocols: ['http', 'https'], require_protocol: true })
    @MaxLength(500)
    @NoNullBytes()
    avatarUrl?: string | null;

    @ApiPropertyOptional({ example: 'Fan de musique électronique et de jazz.' })
    @IsOptional()
    @Transform(trimString)
    @IsString()
    @MaxLength(500)
    @NoNullBytes()
    bio?: string;

    // --- Niveau 2 : Friends Only (@ValidateIf rejette null -> 400 au lieu de 500) ---
    @ApiPropertyOptional({ type: FriendsInfoDto })
    @ValidateIf((_obj, value) => value !== undefined)
    @IsObject()
    @ValidateNested()
    @Type(() => FriendsInfoDto)
    friendsInfo?: FriendsInfoDto;

    // --- Niveau 3 : Private Only ---
    @ApiPropertyOptional({ type: PrivateInfoDto })
    @ValidateIf((_obj, value) => value !== undefined)
    @IsObject()
    @ValidateNested()
    @Type(() => PrivateInfoDto)
    privateInfo?: PrivateInfoDto;

    // --- Niveau 4 : Music Preferences ---
    @ApiPropertyOptional({ type: MusicPreferencesDto })
    @ValidateIf((_obj, value) => value !== undefined)
    @IsObject()
    @ValidateNested()
    @Type(() => MusicPreferencesDto)
    musicPreferences?: MusicPreferencesDto;
}

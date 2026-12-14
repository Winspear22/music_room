/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   auth-actions.dto.ts                                :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: adnen <adnen@student.42.fr>                +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/06 03:55:11 by adnen             #+#    #+#             */
/*   Updated: 2026/12/06 04:11:21 by adnen            ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEmail, IsNotEmpty, IsOptional, IsString, Matches, MaxLength, MinLength } from 'class-validator';

function trimString({ value }: { value: unknown }): unknown
{
    if (typeof value === 'string')
        return value.trim();
    return value;
}

export class VerifyMailDto
{
    @ApiProperty()
    @Transform(trimString)
    @IsString()
    @IsNotEmpty()
    @Matches(/^[a-f0-9]{64}$/, { message: 'token must be a valid 64-char hex token' })
    token!: string;
}

export class EmailOnlyDto
{
    @ApiProperty({ example: 'alice@42.fr' })
    @Transform(trimString)
    @IsEmail()
    @MaxLength(255)
    email!: string;
}

export class ResetPasswordDto
{
    @ApiProperty()
    @Transform(trimString)
    @IsString()
    @IsNotEmpty()
    @Matches(/^[a-f0-9]{64}$/, { message: 'token must be a valid 64-char hex token' })
    token!: string;

    @ApiProperty({ example: 'NewStrongPass#2026' })
    @IsString()
    @MinLength(10)
    @MaxLength(128)
    @Matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^a-zA-Z0-9]).+$/, {
        message: 'newPassword must include uppercase, lowercase, number and special character',
    })
    newPassword!: string;
}

export class SetPasswordDto
{
    @ApiPropertyOptional({ description: 'Required only if account already has a password' })
    @IsOptional()
    @IsString()
    @MaxLength(128)
    currentPassword?: string;

    @ApiProperty({ example: 'NewStrongPass#2026' })
    @IsString()
    @MinLength(10)
    @MaxLength(128)
    @Matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^a-zA-Z0-9]).+$/, {
        message: 'newPassword must include uppercase, lowercase, number and special character',
    })
    newPassword!: string;
}
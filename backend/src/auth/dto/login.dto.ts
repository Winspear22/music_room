/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   login.dto.ts                                       :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: adnen <adnen@student.42.fr>                +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/07 03:02:29 by adnen             #+#    #+#             */
/*   Updated: 2026/12/07 04:03:37 by adnen            ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEmail, IsNotEmpty, IsString, Matches, MaxLength } from 'class-validator';

function trimString({ value }: { value: unknown }): unknown
{
    if (typeof value === 'string')
        return value.trim();
    return value;
}

export class LoginDto
{
    @ApiProperty({ example: 'alice@42.fr' })
    @Transform(trimString)
    @IsEmail()
    @MaxLength(255)
    email!: string;

    @ApiProperty({ example: 'SuperSecure#2026' })
    @IsString()
    @IsNotEmpty()
    @MaxLength(128)
    password!: string;
}

export class RefreshTokenDto
{
    @ApiProperty()
    @Transform(trimString)
    @IsString()
    @IsNotEmpty()
    @Matches(/^[a-f0-9]{96}$/, { message: 'refreshToken must be a valid 96-char hex token' })
    refreshToken!: string;
}
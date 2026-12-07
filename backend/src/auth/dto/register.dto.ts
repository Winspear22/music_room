/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   register.dto.ts                                    :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: adnen <adnen@student.42.fr>                +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/06 03:38:03 by adnen             #+#    #+#             */
/*   Updated: 2026/12/06 03:39:23 by adnen            ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEmail, IsString, Matches, MaxLength, MinLength } from 'class-validator';

function trimString({ value }: { value: unknown }): unknown
{
    if (typeof value === 'string')
        return value.trim();
    return value;
}

export class RegisterDTO
{
    @ApiProperty({ example: 'alice@42.fr' })
    @Transform(trimString)
    @IsEmail()
    @MaxLength(255)
    email!: string;

    @ApiProperty({ example: 'alice_music' })
    @Transform(trimString)
    @IsString()
    @MinLength(3)
    @MaxLength(30)
    @Matches(/^[a-zA-Z0-9_]+$/,
    {
        message: 'username must contain only letters, numbers and underscores',
    })
    username!: string;

    @ApiProperty({ example: 'SuperSecure#2026' })
    @IsString()
    @MinLength(10)
    @MaxLength(128)
    @Matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^a-zA-Z0-9]).+$/,
    {
        message: 'password must include uppercase, lowercase, number and special character',
    })
    password!: string;
}
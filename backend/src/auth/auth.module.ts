/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   auth.module.ts                                     :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: adnen <adnen@student.42.fr>                +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/07 02:59:55 by adnen             #+#    #+#             */
/*   Updated: 2026/12/07 04:06:08 by adnen            ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import { Module } from '@nestjs/common';
import { type ConfigType } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { TypeOrmModule } from '@nestjs/typeorm';
import authConfig from '../config/auth.config.js';
import { MailModule } from '../mail/mail.module.js';
import { User } from '../users/entities/user.entity.js';
import { AuthController } from './auth.controller.js';
import { ClassicAuthService } from './classic-auth.service.js';
import { AuthToken } from './entities/auth-token.entity.js';
import { RefreshToken } from './entities/refresh-token.entity.js';
import { PasswordResetService } from './password-reset.service.js';
import { PasswordService } from './password.service.js';
import { SessionService } from './session.service.js';

@Module({
    imports: [
        TypeOrmModule.forFeature([User, AuthToken, RefreshToken]),
        MailModule,
        JwtModule.registerAsync({
            global: true,
            inject: [authConfig.KEY],
            useFactory: (cfg: ConfigType<typeof authConfig>) => ({
                secret: cfg.jwtAccessSecret,
                signOptions: { expiresIn: cfg.jwtAccessTtlSeconds },
            }),
        }),
    ],
    controllers: [AuthController],
    providers: [ClassicAuthService, SessionService, PasswordResetService, PasswordService],
    exports: [ClassicAuthService, SessionService, PasswordResetService, PasswordService],
})
export class AuthModule {}
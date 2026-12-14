/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   auth.module.ts                                     :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: adnen <adnen@student.42.fr>                +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/07 02:59:55 by adnen             #+#    #+#             */
/*   Updated: 2026/12/07 04:48:56 by adnen            ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import { Module, type OnModuleInit } from '@nestjs/common';
import { type ConfigType } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { TypeOrmModule } from '@nestjs/typeorm';
import authConfig from '../config/auth.config.js';
import { MailModule } from '../mail/mail.module.js';
import { User } from '../users/entities/user.entity.js';
import { AuthController } from './auth.controller.js';
import { ClassicAuthService } from './classic-auth.service.js';
import { AuthToken } from './entities/auth-token.entity.js';
import { OAuthAccount } from './entities/oauth-account.entity.js';
import { RefreshToken } from './entities/refresh-token.entity.js';
import { FacebookService } from './oauth/facebook.service.js';
import { FortyTwoService } from './oauth/forty-two.service.js';
import { GoogleService } from './oauth/google.service.js';
import { OAuthController } from './oauth/oauth.controller.js';
import { OAuthService } from './oauth/oauth.service.js';
import { PasswordResetService } from './password-reset.service.js';
import { PasswordService } from './password.service.js';
import { SessionService } from './session.service.js';

@Module({
    imports: [
        TypeOrmModule.forFeature([User, AuthToken, RefreshToken, OAuthAccount]),
        MailModule,
        JwtModule.registerAsync({
            global: true,
            inject: [authConfig.KEY],
            useFactory: (cfg: ConfigType<typeof authConfig>) => ({
                secret: cfg.jwtAccessSecret,
                signOptions: {
                    expiresIn: cfg.jwtAccessTtlSeconds,
                    algorithm: 'HS256',
                },
                verifyOptions: {
                    algorithms: ['HS256'],
                },
            }),
        }),
    ],
    controllers: [AuthController, OAuthController],
    providers: [
        ClassicAuthService,
        SessionService,
        PasswordResetService,
        PasswordService,
        OAuthService,
        GoogleService,
        FacebookService,
        FortyTwoService,
    ],
    exports: [ClassicAuthService, SessionService, PasswordResetService, PasswordService],
})
export class AuthModule implements OnModuleInit
{
    constructor(
        private readonly oauthService: OAuthService,
        private readonly googleService: GoogleService,
        private readonly facebookService: FacebookService,
        private readonly fortyTwoService: FortyTwoService,
    ) {}

    onModuleInit(): void
    {
        this.oauthService.registerStrategy(this.googleService);
        this.oauthService.registerStrategy(this.facebookService);
        this.oauthService.registerStrategy(this.fortyTwoService);
    }
}
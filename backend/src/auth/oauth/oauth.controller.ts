/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   oauth.controller.ts                                :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: adnen <adnen@student.42.fr>                +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/07 03:19:25 by adnen             #+#    #+#             */
/*   Updated: 2026/12/07 04:48:28 by adnen            ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import {
    Body,
    Controller,
    Delete,
    Get,
    Header,
    HttpCode,
    HttpStatus,
    Inject,
    Param,
    Post,
    Query,
    Req,
    Res,
} from '@nestjs/common';
import { type ConfigType } from '@nestjs/config';
import { ApiBearerAuth, ApiOperation, ApiProperty, ApiQuery, ApiTags } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsString, Matches } from 'class-validator';
import type { Request, Response } from 'express';
import { type AuthUser, CurrentUser } from '../../common/decorators/current-user.decorator.js';
import { Public } from '../../common/decorators/public.decorator.js';
import { RateLimit } from '../../common/decorators/rate-limit.decorator.js';
import authConfig from '../../config/auth.config.js';
import { type OAuthCallbackResult, OAuthService } from './oauth.service.js';
import { CODE_VERIFIER_RE, OTC_RE } from './oauth.utils.js';

function trimString({ value }: { value: unknown }): unknown
{
    if (typeof value === 'string')
        return value.trim();
    return value;
}

export class OAuthExchangeDto
{
    @ApiProperty({ description: 'Code à usage unique reçu dans ?otc= (60s)' })
    @Transform(trimString)
    @IsString()
    @Matches(OTC_RE, { message: 'otc must be a 64-char hex string' })
    otc!: string;

    @ApiProperty({ description: 'code_verifier PKCE généré par le client avant la redirection' })
    @IsString()
    @Matches(CODE_VERIFIER_RE, { message: 'codeVerifier must be a valid PKCE verifier (43-128 chars)' })
    codeVerifier!: string;
}

function resolveClientType(client: unknown): 'web' | 'mobile'
{
    if (client === 'mobile')
        return 'mobile';
    return 'web';
}

@ApiTags('OAuth')
@Controller('auth/oauth')
export class OAuthController
{
    constructor(
        private readonly oauthService: OAuthService,
        @Inject(authConfig.KEY)
        private readonly config: ConfigType<typeof authConfig>,
    ) {}

    // Redirige vers le frontend (web) ou le deep link (mobile) avec ?otc= ou ?error= (jamais de token dans l'URL)
    private buildClientRedirect(result: OAuthCallbackResult): string
    {
        const params = new URLSearchParams({ mode: result.mode });
        if (result.otc)
            params.set('otc', result.otc);
        if (result.error)
            params.set('error', result.error);

        if (result.clientType === 'mobile')
            return `${this.config.mobileDeepLinkUrl}?${params.toString()}`;
        return `${this.config.frontendUrl.replace(/\/+$/, '')}/auth/callback?${params.toString()}`;
    }

    // IMPORTANT : toujours déclarer @Get('accounts') AVANT @Get(':provider')
    @Get('accounts')
    @RateLimit(60, 60)
    @Header('Cache-Control', 'no-store')
    @ApiBearerAuth('access-token')
    @ApiOperation({ summary: 'List OAuth providers currently linked to authenticated user' })
    async listLinkedAccounts(@CurrentUser() user: AuthUser)
    {
        const providers = await this.oauthService.getLinkedProviders(user.id);
        return { providers };
    }

    @Public()
    @Get(':provider')
    @RateLimit(30, 60)
    @Header('Cache-Control', 'no-store')
    @ApiOperation({ summary: 'Redirect user to Google, Facebook or 42 OAuth login (PKCE code_challenge required)' })
    @ApiQuery({ name: 'code_challenge', required: true, description: 'BASE64URL(SHA256(code_verifier))' })
    @ApiQuery({ name: 'client', required: false, enum: ['web', 'mobile'] })
    async startLogin(
        @Param('provider') provider: string,
        @Query('client') client: unknown,
        @Query('code_challenge') codeChallenge: unknown,
        @Res() res: Response,
    )
    {
        const url = await this.oauthService.buildAuthorizationUrl(
            provider,
            { mode: 'login', clientType: resolveClientType(client) },
            codeChallenge,
        );
        res.redirect(url);
    }

    @Post('link/:provider')
    @RateLimit(30, 60)
    @Header('Cache-Control', 'no-store')
    @ApiBearerAuth('access-token')
    @ApiOperation({ summary: 'Generate OAuth URL to link Google, Facebook or 42 to current account' })
    @ApiQuery({ name: 'code_challenge', required: true, description: 'BASE64URL(SHA256(code_verifier))' })
    @ApiQuery({ name: 'client', required: false, enum: ['web', 'mobile'] })
    async startLink(
        @Param('provider') provider: string,
        @CurrentUser() user: AuthUser,
        @Query('client') client: unknown,
        @Query('code_challenge') codeChallenge: unknown,
    )
    {
        const authorizationUrl = await this.oauthService.buildAuthorizationUrl(
            provider,
            { mode: 'link', userId: user.id, clientType: resolveClientType(client) },
            codeChallenge,
        );
        return { authorizationUrl };
    }

    @Public()
    @Get(':provider/callback')
    @RateLimit(60, 60)
    @ApiOperation({ summary: 'OAuth callback: checks Redis state, then redirects to the client with ?otc= or ?error=' })
    async callback(
        @Param('provider') provider: string,
        @Query('code') code: unknown,
        @Query('state') state: unknown,
        @Query('error') oauthError: unknown,
        @Res() res: Response,
    )
    {
        const result = await this.oauthService.handleCallback(provider, code, state, oauthError);
        res.setHeader('Cache-Control', 'no-store');
        res.redirect(this.buildClientRedirect(result));
    }

    @Public()
    @Post('exchange')
    @RateLimit(30, 60)
    @HttpCode(HttpStatus.OK)
    @Header('Cache-Control', 'no-store')
    @ApiOperation({ summary: 'Web/mobile client exchanges single-use OTC + PKCE code_verifier for JWT + Refresh Token' })
    exchangeLoginCode(@Body() dto: OAuthExchangeDto, @Req() req: Request)
    {
        return this.oauthService.exchangeLoginCode(dto.otc, dto.codeVerifier, {
            ip: req.ip,
            userAgent: req.headers['user-agent'],
        });
    }

    @Post('confirm-link')
    @RateLimit(30, 60)
    @HttpCode(HttpStatus.OK)
    @Header('Cache-Control', 'no-store')
    @ApiBearerAuth('access-token')
    @ApiOperation({ summary: 'Confirm a pending OAuth link (must be the same account that started it)' })
    confirmLink(@Body() dto: OAuthExchangeDto, @CurrentUser() user: AuthUser)
    {
        return this.oauthService.confirmLink(user.id, dto.otc, dto.codeVerifier);
    }

    @Delete('unlink/:provider')
    @RateLimit(15, 60)
    @HttpCode(HttpStatus.NO_CONTENT)
    @ApiBearerAuth('access-token')
    @ApiOperation({ summary: 'Unlink an OAuth provider (refused if last login method)' })
    unlink(@Param('provider') provider: string, @CurrentUser() user: AuthUser)
    {
        return this.oauthService.unlinkProvider(user.id, provider);
    }
}

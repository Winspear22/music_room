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
    Logger,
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

function escapeHtml(raw: string): string
{
    return raw
        .replaceAll('&', '&amp;')
        .replaceAll('<', '&lt;')
        .replaceAll('>', '&gt;')
        .replaceAll('"', '&quot;')
        .replaceAll("'", '&#39;');
}

// Page de retour mobile : déclenche le deep link automatiquement ET fournit un bouton cliquable
// (Chrome Custom Tabs sur Android bloque souvent les 302 vers exp(s):// sans clic utilisateur)
function renderMobileHandoffHtml(deepLinkUrl: string, hasError: boolean): string
{
    const safeHref = escapeHtml(deepLinkUrl);
    const safeJsUrl = JSON.stringify(deepLinkUrl).replaceAll('<', '\\u003c');
    const heading = hasError ? 'Retour vers Music Room' : 'Connexion validée !';
    const subtitle = hasError
        ? 'Appuie sur le bouton ci-dessous pour revenir dans l’application.'
        : 'Redirection automatique vers Music Room… Si rien ne se passe, appuie sur le bouton ci-dessous.';

    return `<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Music Room</title>
<style>
  body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#090A0F;color:#F8FAFC;font-family:-apple-system,BlinkMacSystemFont,Segoe UI,Roboto,sans-serif;padding:24px;box-sizing:border-box}
  .card{max-width:380px;width:100%;background:#12141E;border:1px solid rgba(255,255,255,0.12);border-radius:16px;padding:28px 22px;text-align:center}
  h1{font-size:20px;margin:0 0 10px;color:#F8FAFC}
  p{font-size:14px;line-height:1.5;color:#CBD5E1;margin:0 0 22px}
  a.btn{display:inline-block;background:#E11D48;color:#FFFFFF;text-decoration:none;font-weight:700;padding:13px 22px;border-radius:10px;font-size:15px}
</style>
</head>
<body>
  <div class="card">
    <h1>${heading}</h1>
    <p>${subtitle}</p>
    <a class="btn" href="${safeHref}">Ouvrir Music Room</a>
  </div>
  <script>window.location.replace(${safeJsUrl});</script>
</body>
</html>`;
}

@ApiTags('OAuth')
@Controller('auth/oauth')
export class OAuthController
{
    private readonly logger = new Logger(OAuthController.name);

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
        {
            const target = result.mobileRedirectUri ?? this.config.mobileDeepLinkUrl;
            return `${target}?${params.toString()}`;
        }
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
    @ApiQuery({ name: 'redirect_uri', required: false, description: 'Mobile deep link (Expo Go in dev or configured app scheme)' })
    async startLogin(
        @Param('provider') provider: string,
        @Query('client') client: unknown,
        @Query('code_challenge') codeChallenge: unknown,
        @Query('redirect_uri') redirectUri: unknown,
        @Res() res: Response,
    )
    {
        const clientType = resolveClientType(client);
        this.logger.log(
            `OAuth startLogin provider=${provider} client=${clientType} redirect_uri=${typeof redirectUri === 'string' ? redirectUri : '(none)'}`,
        );
        const url = await this.oauthService.buildAuthorizationUrl(
            provider,
            { mode: 'login', clientType },
            codeChallenge,
            redirectUri,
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
    @ApiQuery({ name: 'redirect_uri', required: false, description: 'Mobile deep link (Expo Go in dev or configured app scheme)' })
    async startLink(
        @Param('provider') provider: string,
        @CurrentUser() user: AuthUser,
        @Query('client') client: unknown,
        @Query('code_challenge') codeChallenge: unknown,
        @Query('redirect_uri') redirectUri: unknown,
    )
    {
        const authorizationUrl = await this.oauthService.buildAuthorizationUrl(
            provider,
            { mode: 'link', userId: user.id, clientType: resolveClientType(client) },
            codeChallenge,
            redirectUri,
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
        const redirectUrl = this.buildClientRedirect(result);
        if (result.clientType === 'mobile')
        {
            const targetBase = result.mobileRedirectUri ?? this.config.mobileDeepLinkUrl;
            this.logger.log(`OAuth mobile handoff -> ${targetBase} (mode=${result.mode}, ok=${Boolean(result.otc)})`);
            res.status(HttpStatus.OK).type('text/html; charset=utf-8').send(
                renderMobileHandoffHtml(redirectUrl, Boolean(result.error)),
            );
            return;
        }
        res.redirect(redirectUrl);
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

/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   google.service.ts                                  :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: adnen <adnen@student.42.fr>                +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/07 03:19:17 by adnen             #+#    #+#             */
/*   Updated: 2026/12/07 04:47:39 by adnen            ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import {
    Inject,
    Injectable,
    ServiceUnavailableException,
    UnauthorizedException,
} from '@nestjs/common';
import { type ConfigType } from '@nestjs/config';
import oauthConfig from '../../config/oauth.config.js';
import { type OAuthFlowMode, type OAuthProfile, type OAuthProviderStrategy } from './oauth-provider.interface.js';

@Injectable()
export class GoogleService implements OAuthProviderStrategy
{
    readonly provider = 'google' as const;

    constructor(
        @Inject(oauthConfig.KEY)
        private readonly config: ConfigType<typeof oauthConfig>,
    ) {}

    private ensureConfigured()
    {
        const { clientId, clientSecret, callbackUrl } = this.config.google;
        if (!clientId || !clientSecret || !callbackUrl)
            throw new ServiceUnavailableException('Google OAuth is not configured');
        return { clientId, clientSecret, callbackUrl };
    }

    getAuthorizationUrl(state: string, mode?: OAuthFlowMode): string
    {
        const { clientId, callbackUrl } = this.ensureConfigured();
        const params = new URLSearchParams({
            client_id: clientId,
            redirect_uri: callbackUrl,
            response_type: 'code',
            scope: 'openid email profile',
            state,
        });
        // En mode liaison, force le sélecteur de compte Gmail pour pouvoir choisir un autre compte facilement
        if (mode === 'link')
            params.set('prompt', 'select_account');
        return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
    }

    async exchangeCodeForProfile(code: string): Promise<OAuthProfile>
    {
        const { clientId, clientSecret, callbackUrl } = this.ensureConfigured();

        try
        {
            const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
                method: 'POST',
                headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
                body: new URLSearchParams({
                    grant_type: 'authorization_code',
                    client_id: clientId,
                    client_secret: clientSecret,
                    code,
                    redirect_uri: callbackUrl,
                }),
                signal: AbortSignal.timeout(8000),
            });
            if (!tokenRes.ok)
                throw new UnauthorizedException('Google token exchange failed');

            const tokenJson = (await tokenRes.json()) as { access_token?: unknown };
            if (!tokenJson || typeof tokenJson.access_token !== 'string' || !tokenJson.access_token)
                throw new UnauthorizedException('Google access token missing');

            const userRes = await fetch('https://openidconnect.googleapis.com/v1/userinfo', {
                headers: { Authorization: `Bearer ${tokenJson.access_token}` },
                signal: AbortSignal.timeout(8000),
            });
            if (!userRes.ok)
                throw new UnauthorizedException('Google profile fetch failed');

            const me = (await userRes.json()) as {
                sub?: unknown;
                email?: string;
                email_verified?: boolean;
                name?: string;
                picture?: string;
            };
            if (!me || typeof me.sub !== 'string' || !me.sub)
                throw new UnauthorizedException('Google user id missing');

            return {
                provider: 'google',
                providerUserId: me.sub,
                email: me.email ?? null,
                emailVerified: me.email_verified === true,
                displayName: me.name ?? null,
                usernameSuggestion: me.email?.split('@')[0] ?? me.name ?? 'google_user',
                avatarUrl: me.picture ?? null,
            };
        }
        catch (err)
        {
            if (err instanceof UnauthorizedException)
                throw err;
            throw new UnauthorizedException('Google OAuth request failed');
        }
    }
}

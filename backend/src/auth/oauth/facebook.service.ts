/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   facebook.service.ts                                :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: adnen <adnen@student.42.fr>                +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/07 03:19:14 by adnen             #+#    #+#             */
/*   Updated: 2026/12/07 04:47:50 by adnen            ###   ########.fr       */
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
import { type OAuthProfile, type OAuthProviderStrategy } from './oauth-provider.interface.js';

@Injectable()
export class FacebookService implements OAuthProviderStrategy
{
    readonly provider = 'facebook' as const;

    constructor(
        @Inject(oauthConfig.KEY)
        private readonly config: ConfigType<typeof oauthConfig>,
    ) {}

    private ensureConfigured()
    {
        const { clientId, clientSecret, callbackUrl } = this.config.facebook;
        if (!clientId || !clientSecret || !callbackUrl)
            throw new ServiceUnavailableException('Facebook OAuth is not configured');
        return { clientId, clientSecret, callbackUrl };
    }

    getAuthorizationUrl(state: string): string
    {
        const { clientId, callbackUrl } = this.ensureConfigured();
        const params = new URLSearchParams({
            client_id: clientId,
            redirect_uri: callbackUrl,
            response_type: 'code',
            scope: 'email,public_profile',
            state,
        });
        return `https://www.facebook.com/v21.0/dialog/oauth?${params.toString()}`;
    }

    async exchangeCodeForProfile(code: string): Promise<OAuthProfile>
    {
        const { clientId, clientSecret, callbackUrl } = this.ensureConfigured();

        try
        {
            const tokenRes = await fetch('https://graph.facebook.com/v21.0/oauth/access_token', {
                method: 'POST',
                headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
                body: new URLSearchParams({
                    client_id: clientId,
                    client_secret: clientSecret,
                    redirect_uri: callbackUrl,
                    code,
                }),
                signal: AbortSignal.timeout(8000),
            });
            if (!tokenRes.ok)
                throw new UnauthorizedException('Facebook token exchange failed');

            const tokenJson = (await tokenRes.json()) as { access_token?: unknown };
            if (!tokenJson || typeof tokenJson.access_token !== 'string' || !tokenJson.access_token)
                throw new UnauthorizedException('Facebook access token missing');

            // Token envoyé dans le header Bearer (pas dans l'URL, évite les fuites dans les logs)
            const userRes = await fetch(
                'https://graph.facebook.com/v21.0/me?fields=id,name,email,picture.type(large)',
                {
                    headers: { Authorization: `Bearer ${tokenJson.access_token}` },
                    signal: AbortSignal.timeout(8000),
                },
            );
            if (!userRes.ok)
                throw new UnauthorizedException('Facebook profile fetch failed');

            const me = (await userRes.json()) as {
                id?: unknown;
                name?: string;
                email?: string;
                picture?: { data?: { url?: string } };
            };
            if (!me || typeof me.id !== 'string' || !me.id)
                throw new UnauthorizedException('Facebook user id missing');

            return {
                provider: 'facebook',
                providerUserId: me.id,
                email: me.email ?? null,
                emailVerified: Boolean(me.email),
                displayName: me.name ?? null,
                usernameSuggestion: me.email?.split('@')[0] ?? me.name ?? 'fb_user',
                avatarUrl: me.picture?.data?.url ?? null,
            };
        }
        catch (err)
        {
            if (err instanceof UnauthorizedException)
                throw err;
            throw new UnauthorizedException('Facebook OAuth request failed');
        }
    }
}

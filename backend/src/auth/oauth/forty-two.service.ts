/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   forty-two.service.ts                               :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: adnen <adnen@student.42.fr>                +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/07 04:48:13 by adnen             #+#    #+#             */
/*   Updated: 2026/12/07 04:48:18 by adnen            ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import {
    Inject,
    Injectable,
    Logger,
    ServiceUnavailableException,
    UnauthorizedException,
} from '@nestjs/common';
import { type ConfigType } from '@nestjs/config';
import oauthConfig from '../../config/oauth.config.js';
import { type OAuthProfile, type OAuthProviderStrategy } from './oauth-provider.interface.js';

@Injectable()
export class FortyTwoService implements OAuthProviderStrategy
{
    readonly provider = '42' as const;
    private readonly logger = new Logger(FortyTwoService.name);

    constructor(
        @Inject(oauthConfig.KEY)
        private readonly config: ConfigType<typeof oauthConfig>,
    ) {}

    private ensureConfigured()
    {
        const { clientId, clientSecret, callbackUrl } = this.config.fortyTwo;
        if (!clientId || !clientSecret || !callbackUrl)
            throw new ServiceUnavailableException('42 OAuth is not configured');
        return { clientId, clientSecret, callbackUrl };
    }

    getAuthorizationUrl(state: string): string
    {
        const { clientId, callbackUrl } = this.ensureConfigured();
        const params = new URLSearchParams({
            client_id: clientId,
            redirect_uri: callbackUrl,
            response_type: 'code',
            scope: 'public',
            state,
        });
        return `https://api.intra.42.fr/oauth/authorize?${params.toString()}`;
    }

    async exchangeCodeForProfile(code: string): Promise<OAuthProfile>
    {
        const { clientId, clientSecret, callbackUrl } = this.ensureConfigured();

        try
        {
            const tokenRes = await fetch('https://api.intra.42.fr/oauth/token', {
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
            {
                // Le secret Intra 42 expire environ tous les 30 jours !
                if (tokenRes.status === 401)
                    this.logger.error('42 OAuth returned 401: rotate FORTYTWO_CLIENT_SECRET in .env if expired!');
                throw new UnauthorizedException('42 OAuth token exchange failed');
            }

            const tokenJson = (await tokenRes.json()) as { access_token?: unknown };
            if (!tokenJson || typeof tokenJson.access_token !== 'string' || !tokenJson.access_token)
                throw new UnauthorizedException('42 access token missing');

            // Un seul appel /v2/me (rate limit 42 = 2 req/s), puis nos propres JWT prennent le relais
            const userRes = await fetch('https://api.intra.42.fr/v2/me', {
                headers: { Authorization: `Bearer ${tokenJson.access_token}` },
                signal: AbortSignal.timeout(8000),
            });
            if (!userRes.ok)
                throw new UnauthorizedException('42 OAuth profile fetch failed');

            const me = (await userRes.json()) as {
                id?: unknown;
                login?: string;
                email?: string;
                usual_full_name?: string | null;
                displayname?: string | null;
                image?: { link?: string | null };
            };
            if (!me)
                throw new UnauthorizedException('42 user id missing');
            const hasValidId = (typeof me.id === 'number' && Number.isFinite(me.id))
                || (typeof me.id === 'string' && me.id.trim().length > 0);
            if (!hasValidId)
                throw new UnauthorizedException('42 user id missing');

            return {
                provider: '42',
                // L'API 42 renvoie un entier (ex: 123456) -> toujours convertir en string
                providerUserId: String(me.id),
                email: me.email ?? null,
                emailVerified: true,
                displayName: me.usual_full_name ?? me.displayname ?? me.login ?? null,
                usernameSuggestion: me.login ?? '42_user',
                avatarUrl: me.image?.link ?? null,
            };
        }
        catch (err)
        {
            if (err instanceof UnauthorizedException)
                throw err;
            throw new UnauthorizedException('42 OAuth request failed');
        }
    }
}
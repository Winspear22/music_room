/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   oauth-provider.interface.ts                        :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: adnen <adnen@student.42.fr>                +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/07 03:19:19 by adnen             #+#    #+#             */
/*   Updated: 2026/12/07 04:43:51 by adnen            ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import { type OAuthProvider } from '../entities/oauth-account.entity.js';

// Profil normalisé renvoyé par Google, Facebook ou Intra 42
export interface OAuthProfile
{
    provider: OAuthProvider;
    providerUserId: string;
    email: string | null;
    emailVerified: boolean;
    displayName: string | null;
    usernameSuggestion: string;
    avatarUrl: string | null;
}

export type OAuthFlowMode = 'login' | 'link';

// Contrat commun que doivent implémenter GoogleService, FacebookService et FortyTwoService
export interface OAuthProviderStrategy
{
    readonly provider: OAuthProvider;
    getAuthorizationUrl(state: string, mode?: OAuthFlowMode): string;
    exchangeCodeForProfile(code: string): Promise<OAuthProfile>;
}
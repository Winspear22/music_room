/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   oauth.config.ts                                    :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: adnen <adnen@student.42.fr>                +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/07 03:02:56 by adnen             #+#    #+#             */
/*   Updated: 2026/12/07 04:41:32 by adnen            ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import { registerAs } from '@nestjs/config';

export default registerAs('oauth', () => ({
    google: {
        clientId: process.env.GOOGLE_CLIENT_ID ?? '',
        clientSecret: process.env.GOOGLE_CLIENT_SECRET ?? '',
        callbackUrl: process.env.GOOGLE_CALLBACK_URL ?? '',
    },
    facebook: {
        clientId: process.env.FACEBOOK_CLIENT_ID ?? '',
        clientSecret: process.env.FACEBOOK_CLIENT_SECRET ?? '',
        callbackUrl: process.env.FACEBOOK_CALLBACK_URL ?? '',
    },
    fortyTwo: {
        clientId: process.env.FORTYTWO_CLIENT_ID ?? '',
        clientSecret: process.env.FORTYTWO_CLIENT_SECRET ?? '',
        callbackUrl: process.env.FORTYTWO_CALLBACK_URL ?? '',
    },
}));
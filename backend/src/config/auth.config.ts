/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   auth.config.ts                                     :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: adnen <adnen@student.42.fr>                +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/06 03:26:48 by adnen             #+#    #+#             */
/*   Updated: 2026/12/06 03:27:33 by adnen            ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

// backend/src/config/auth.config.ts
import { registerAs } from '@nestjs/config';

export default registerAs('auth', () => ({
    // Validé au démarrage par Joi (min 32 caractères, obligatoire)
    jwtAccessSecret: process.env.JWT_ACCESS_SECRET!,
    // Durée de vie courte pour l'Access JWT : 900s = 15 minutes (limite l'impact d'un vol)
    jwtAccessTtlSeconds: Number(process.env.JWT_ACCESS_TTL_SECONDS ?? 900),
    // Durée de vie du Refresh Token rotatif en base : 14 jours
    refreshTokenTtlDays: Number(process.env.REFRESH_TOKEN_TTL_DAYS ?? 14),
    // TTL du lien de validation d'email (V.1) : 24 heures
    emailVerificationTtlHours: Number(process.env.EMAIL_VERIFICATION_TTL_HOURS ?? 24),
    // TTL du lien de réinitialisation de mot de passe (V.1) : 15 minutes
    passwordResetTtlMinutes: Number(process.env.PASSWORD_RESET_TTL_MINUTES ?? 15),
    frontendUrl: process.env.FRONTEND_URL ?? 'http://localhost:8081',
    mobileDeepLinkUrl: process.env.MOBILE_DEEP_LINK_URL ?? 'musicroom://auth/callback',
    allowExpoGoRedirect: process.env.NODE_ENV !== 'production',
}));
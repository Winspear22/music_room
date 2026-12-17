/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   env.validation.ts                                  :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: adnen <adnen@student.42.fr>                +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/11/27 14:34:25 by adnen             #+#    #+#             */
/*   Updated: 2026/12/07 04:41:58 by adnen            ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import Joi from 'joi';

export const envValidationSchema = Joi.object({
  NODE_ENV: Joi.string()
    .valid('development', 'production', 'test')
    .default('development'),
  PORT: Joi.number().port().default(3000),

  POSTGRES_HOST: Joi.string().required(),
  POSTGRES_PORT: Joi.number().port().default(5432),
  POSTGRES_HOST_PORT: Joi.number().port().optional(),
  POSTGRES_USER: Joi.string().required(),
  POSTGRES_PASSWORD: Joi.string().required(),
  POSTGRES_DB: Joi.string().required(),
  REDIS_HOST: Joi.string().required(),
  REDIS_PORT: Joi.number().port().default(6379),
  REDIS_PASSWORD: Joi.string().required(),
  SMTP_HOST: Joi.string().required(),
  SMTP_PORT: Joi.number().port().default(587),
  SMTP_FROM: Joi.string().required(),
  MAILPIT_UI_PORT: Joi.number().port().optional(),
  SWAGGER_ENABLED: Joi.boolean().default(false),
  TRUST_PROXY: Joi.string().default('false'),
  JWT_ACCESS_SECRET: Joi.string().min(32).required(),
  JWT_ACCESS_TTL_SECONDS: Joi.number().integer().min(60).max(3600).default(900),
  REFRESH_TOKEN_TTL_DAYS: Joi.number().integer().min(1).default(14),
  EMAIL_VERIFICATION_TTL_HOURS: Joi.number().integer().min(1).default(24),
  PASSWORD_RESET_TTL_MINUTES: Joi.number().integer().min(5).default(15),
  FRONTEND_URL: Joi.string()
    .uri({ scheme: ['http', 'https'] })
    .default('http://localhost:8081'),
  MOBILE_DEEP_LINK_URL: Joi.string().default('musicroom://auth/callback'),
  GOOGLE_CLIENT_ID: Joi.string().allow('').optional(),
  GOOGLE_CLIENT_SECRET: Joi.string().allow('').optional(),
  GOOGLE_CALLBACK_URL: Joi.string()
    .uri({ scheme: ['http', 'https'] })
    .allow('')
    .optional(),
  FACEBOOK_CLIENT_ID: Joi.string().allow('').optional(),
  FACEBOOK_CLIENT_SECRET: Joi.string().allow('').optional(),
  FACEBOOK_CALLBACK_URL: Joi.string()
    .uri({ scheme: ['http', 'https'] })
    .allow('')
    .optional(),
  FORTYTWO_CLIENT_ID: Joi.string().allow('').optional(),
  FORTYTWO_CLIENT_SECRET: Joi.string().allow('').optional(),
  FORTYTWO_CALLBACK_URL: Joi.string()
    .uri({ scheme: ['http', 'https'] })
    .allow('')
    .optional(),

  // Fournisseur musical (Deezer, API catalogue publique : aucune clé requise)
  DEEZER_TIMEOUT_MS: Joi.number().integer().min(500).max(15000).default(4000),
  DEEZER_MAX_RETRIES: Joi.number().integer().min(0).max(4).default(2),
  DEEZER_RETRY_BASE_DELAY_MS: Joi.number().integer().min(0).max(5000).default(200),
  DEEZER_OUTBOUND_LIMIT: Joi.number().integer().min(1).max(50).default(40),
  DEEZER_OUTBOUND_WINDOW_SECONDS: Joi.number().integer().min(1).max(60).default(5),
  MUSIC_SEARCH_CACHE_TTL_SECONDS: Joi.number().integer().min(0).max(600).default(300), // < durée de vie des URLs d'extrait (~15 min)
  MUSIC_METADATA_CACHE_TTL_SECONDS: Joi.number().integer().min(0).max(86400).default(3600),
});

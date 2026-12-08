/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   client-log.middleware.ts                           :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: adnen <adnen@student.42.fr>                +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/08 05:35:00 by adnen             #+#    #+#             */
/*   Updated: 2026/12/08 05:35:00 by adnen            ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import { Injectable, Logger, type NestMiddleware } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';

type AuthenticatedRequest = Request & { user?: { id?: string } };

// Nettoie les caractères de contrôle (bloque l'injection CRLF dans les logs) et borne à 64 car.
function sanitizeHeader(raw: string | string[] | undefined): string
{
    if (typeof raw !== 'string')
        return 'unknown';
    const cleaned = Array.from(raw.trim())
        .filter((ch) =>
        {
            const code = ch.charCodeAt(0);
            return code >= 32 && code !== 127;
        })
        .slice(0, 64)
        .join('');
    if (!cleaned)
        return 'unknown';
    return cleaned;
}

// Exigence V.6 : toute action de l'app mobile génère un log backend (Platform, Device, Version)
@Injectable()
export class ClientLogMiddleware implements NestMiddleware
{
    private readonly logger = new Logger('ClientAction');

    use(req: AuthenticatedRequest, res: Response, next: NextFunction): void
    {
        const path = req.originalUrl.split('?')[0];
        if (path === '/api/v1/health')
        {
            next();
            return;
        }

        const startedAt = Date.now();
        const platform = sanitizeHeader(req.headers['x-app-platform']);
        const device = sanitizeHeader(req.headers['x-app-device']);
        const appVersion = sanitizeHeader(req.headers['x-app-version']);

        res.on('finish', () =>
        {
            const durationMs = Date.now() - startedAt;
            const userId = req.user?.id ?? 'anonymous';
            this.logger.log(
                `${req.method} ${path} ${res.statusCode} ${durationMs}ms | user=${userId} platform=${platform} device=${device} version=${appVersion}`,
            );
        });

        next();
    }
}

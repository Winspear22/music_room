/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   main.ts                                            :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: adnen <adnen@student.42.fr>                +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/11/25 14:30:00 by adnen             #+#    #+#             */
/*   Updated: 2026/12/14 04:25:00 by adnen            ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { type NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import express, { type NextFunction, type Request, type Response } from 'express';
import { AppModule } from './app.module.js';

function parseTrustProxy(raw: string): boolean | number | string
{
    const trimmed = raw.trim();
    if (!trimmed || trimmed === 'false')
        return false;
    if (trimmed === 'true')
        return true;
    if (/^\d+$/.test(trimmed))
        return Number(trimmed);
    return trimmed;
}

function buildAllowedOrigins(frontendUrl: string, isProd: boolean): string[]
{
    const origins = new Set<string>();
    try
    {
        origins.add(new URL(frontendUrl).origin);
    }
    catch
    {
        origins.add('http://localhost:8081');
    }
    if (!isProd)
    {
        origins.add('http://localhost:8081');
        origins.add('http://127.0.0.1:8081');
    }
    return Array.from(origins);
}

async function bootstrap()
{
    const app = await NestFactory.create<NestExpressApplication>(AppModule, { bodyParser: false });
    const configService = app.get(ConfigService);
    const isProd = configService.get<string>('NODE_ENV') === 'production';

    app.set('trust proxy', parseTrustProxy(configService.get<string>('TRUST_PROXY', 'false')));
    app.disable('x-powered-by');
    app.use(express.json({ limit: '16kb' }));
    app.use(express.urlencoded({ extended: true, limit: '16kb' }));
    app.use((_req: Request, res: Response, next: NextFunction) =>
    {
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.setHeader('X-Frame-Options', 'DENY');
        res.setHeader('Referrer-Policy', 'no-referrer');
        next();
    });
    app.enableShutdownHooks();
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(
        new ValidationPipe({
            whitelist: true,
            forbidNonWhitelisted: true,
            transform: true,
        }),
    );

    const frontendUrl = configService.get<string>('FRONTEND_URL', 'http://localhost:8081');
    app.enableCors({
        origin: buildAllowedOrigins(frontendUrl, isProd),
        methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
        allowedHeaders: ['Content-Type', 'Authorization', 'X-App-Platform', 'X-App-Device', 'X-App-Version', 'ngrok-skip-browser-warning'],
        maxAge: 600,
    });

    // Swagger strictement désactivé en production (même si SWAGGER_ENABLED=true dans l'env)
    if (!isProd && configService.get<boolean>('SWAGGER_ENABLED', false))
    {
        const swaggerConfig = new DocumentBuilder()
            .setTitle('Music Room API')
            .setDescription(
                'Collaborative music events, live track voting, playlists & control delegation API. Made by adaloui and amlasri.',
            )
            .setVersion('1.0')
            .addBearerAuth(
                { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
                'access-token',
            )
            .build();

        const document = SwaggerModule.createDocument(app, swaggerConfig);
        SwaggerModule.setup('api/docs', app, document);
    }

    const port = configService.get<number>('PORT', 3000);
    await app.listen(port, '0.0.0.0');
}
await bootstrap();

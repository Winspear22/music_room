/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   http-exception.filter.ts                           :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: adnen <adnen@student.42.fr>                +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/01 01:26:08 by adnen             #+#    #+#             */
/*   Updated: 2026/12/01 01:42:30 by adnen            ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import { type ArgumentsHost, Catch, type ExceptionFilter, HttpException, HttpStatus } from '@nestjs/common';
import type { Request, Response } from 'express';
import { sendError } from './send-errors.js';

/**
 * Attrape tout ce qui est lancé volontairement dans le code :
 * NotFoundException, BadRequestException, UnauthorizedException, customs...
 */
@Catch(HttpException) // Elle attrape toute les exceptions HTTP (Ex: 400, 401, 500, 422, etc)
export class HttpExceptionFilter implements ExceptionFilter
{
    catch(exception: HttpException, host: ArgumentsHost): void
    {
        const ctx = host.switchToHttp();
        const response = ctx.getResponse<Response>();
        const request = ctx.getRequest<Request>();

        const statusCode = exception.getStatus();
        const payload    = exception.getResponse();

        let message: string | string[] = exception.message;
        let error = HttpStatus[statusCode] ?? exception.name;

        if (typeof payload === 'string') // Si le payload est une chaîne de caractères
        {
            message = payload;
        }
        else if (typeof payload === 'object' && payload !== null) // Si le payload est un objet
        {
            const body = payload as { error?: string; message?: string | string[] };
            if (body.error)
                error = body.error;
            if (body.message)
                message = body.message;
        }
        sendError(response, request, { statusCode, error, message }); // Envoie l'erreur au client
    }
}
/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   database-exception.filter.ts                       :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: adnen <adnen@student.42.fr>                +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/01 01:40:25 by adnen             #+#    #+#             */
/*   Updated: 2026/12/01 01:52:29 by adnen            ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import { type ArgumentsHost, Catch, type ExceptionFilter, HttpStatus, Logger } from '@nestjs/common';
import type { Request, Response } from 'express';
import { QueryFailedError } from 'typeorm';
import { sendError } from './send-errors.js';

/**
 * Attrape les erreurs remontées par TypeORM.
 * Seul cas traduit : 23505 (contrainte d'unicité violée) → 409 Conflict.
 */
@Catch(QueryFailedError)
export class DatabaseExceptionFilter implements ExceptionFilter
{
    private readonly logger = new Logger(DatabaseExceptionFilter.name);
    catch(exception: QueryFailedError, host: ArgumentsHost): void
    {
        const ctx = host.switchToHttp();
        const response = ctx.getResponse<Response>();
        const request = ctx.getRequest<Request>();

        const driverError = exception.driverError as { code?: string };

        if (driverError && driverError.code === '23505')
        {
            sendError(response, request, {statusCode: HttpStatus.CONFLICT, error: 'Conflict', message: 'Resource already exists',});
            return;
        }
        if (driverError && driverError.code === '23514')
        {
            sendError(response, request, {statusCode: HttpStatus.BAD_REQUEST, error: 'Bad Request', message: 'Invalid data constraint'});
            return;
        }
        if (
            driverError
            && (driverError.code === '22021' || driverError.code === '22P05' || driverError.code === '22P02')
        )
        {
            sendError(response, request, {statusCode: HttpStatus.BAD_REQUEST, error: 'Bad Request', message: 'Invalid input encoding or syntax'});
            return;
        }

        this.logger.error(`Unhandled database error: ${exception.message}`, exception.stack);
        sendError(response, request, {statusCode: HttpStatus.INTERNAL_SERVER_ERROR, error: 'Internal Server Error', message: 'Internal server error'});
    }
}
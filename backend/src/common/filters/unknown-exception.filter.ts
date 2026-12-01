/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   unknown-exception.filter.ts                        :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: adnen <adnen@student.42.fr>                +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/01 01:52:59 by adnen             #+#    #+#             */
/*   Updated: 2026/12/01 01:55:37 by adnen            ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import { type ArgumentsHost, Catch, type ExceptionFilter, HttpStatus, Logger } from '@nestjs/common';
import type { Request, Response } from 'express';
import { sendError } from './send-errors.js';

@Catch()
export class UnknownExceptionFilter implements ExceptionFilter
{
    private readonly logger = new Logger(UnknownExceptionFilter.name);

    catch(exception: unknown, host: ArgumentsHost): void
    {
        const ctx = host.switchToHttp();
        const response = ctx.getResponse<Response>();
        const request = ctx.getRequest<Request>();

        this.logger.error(
            `Unexpected error on ${request.method} ${request.url}`,
            exception instanceof Error ? exception.stack : String(exception),
        );
        sendError(response, request, {
            statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
            error: 'Internal Server Error',
            message: 'Internal server error',
        });
    }
}
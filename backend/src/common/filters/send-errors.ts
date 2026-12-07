/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   send-errors.ts                                     :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: adnen <adnen@student.42.fr>                +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/01 01:14:56 by adnen             #+#    #+#             */
/*   Updated: 2026/12/01 01:25:26 by adnen            ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import type { Request, Response } from 'express';

export interface ErrorBody {
  statusCode: number;
  error: string;
  message: string | string[];
}

export function sendError(res: Response, req: Request, body: ErrorBody): void
{
    res.status(body.statusCode).json({
    ...body,
    path: req.url.split('?')[0], // sans la query string (ne jamais renvoyer code/state/token)
    timestamp: new Date().toISOString(),
  });
}
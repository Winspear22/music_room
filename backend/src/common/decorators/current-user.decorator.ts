/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   current-users.decorator.ts                         :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: adnen <adnen@student.42.fr>                +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/03 03:54:44 by adnen             #+#    #+#             */
/*   Updated: 2026/12/03 04:01:43 by adnen            ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import { createParamDecorator, type ExecutionContext } from '@nestjs/common';

// Représente l'utilisateur authentifié injecté dans request.user par JwtAuthGuard (B-ex05)
export interface AuthUser
{
    id: string; // UUID de l'user
    email: string; // email de l'user
    jti: string; // Identifiant unique du JWT (audit / révocation)
}

// Utilisation dans les contrôleurs : @CurrentUser() user: AuthUser
export const CurrentUser = createParamDecorator(
    (_data: unknown, ctx: ExecutionContext): AuthUser =>
    {
        const request = ctx.switchToHttp().getRequest<{ user: AuthUser}>();
        return request.user;
    },
);
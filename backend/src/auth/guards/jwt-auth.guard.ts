/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   jwt-auth.guard.ts                                  :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: adnen <adnen@student.42.fr>                +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/06 03:56:21 by adnen             #+#    #+#             */
/*   Updated: 2026/12/06 04:14:20 by adnen            ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import {
  type CanActivate,
  type ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import type { Request } from 'express';
import { type AuthUser } from '../../common/decorators/current-user.decorator.js';
import { IS_PUBLIC_KEY } from '../../common/decorators/public.decorator.js';

// Contenu (payload) signé à l'intérieur de notre Access JWT
interface JwtPayload
{
    sub: string; // Standard JWT (RFC 7519) : "subject" = UUID de l'utilisateur
    email: string;
    jti: string; // Standard JWT : identifiant unique du token
}

@Injectable()
export class JwtAuthGuard implements CanActivate
{
  constructor(
    private readonly jwtService: JwtService,
    private readonly reflector: Reflector,
  ) {}

    async canActivate(context: ExecutionContext): Promise<boolean>
    {
    // 1. Si la méthode ou le contrôleur porte @Public(), on laisse passer sans JWT
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic)
      return true;

    // 2. Sinon (Deny-by-default), un header "Authorization: Bearer <jwt>" valide est obligatoire
    const request = context.switchToHttp().getRequest<Request & { user?: AuthUser }>();
    const authHeader = request.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer '))
      throw new UnauthorizedException('Missing bearer token');

    const token = authHeader.slice(7);
    try
    {
      const payload = await this.jwtService.verifyAsync<JwtPayload>(token);
      // On mappe payload.sub -> user.id pour correspondre à ton interface AuthUser !
      request.user = { id: payload.sub, email: payload.email, jti: payload.jti };
      return true;
    }
    catch
    {
      throw new UnauthorizedException('Invalid or expired access token');
    }
  }
}
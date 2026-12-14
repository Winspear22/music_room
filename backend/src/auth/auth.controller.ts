/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   auth.controller.ts                                 :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: adnen <adnen@student.42.fr>                +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/07 02:59:42 by adnen             #+#    #+#             */
/*   Updated: 2026/12/07 04:18:44 by adnen            ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import { Body, Controller, Header, HttpCode, HttpStatus, Post, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { type AuthUser, CurrentUser } from '../common/decorators/current-user.decorator.js';
import { Public } from '../common/decorators/public.decorator.js';
import { RateLimit } from '../common/decorators/rate-limit.decorator.js';
import { ClassicAuthService } from './classic-auth.service.js';
import { LoginDto, RefreshTokenDto } from './dto/login.dto.js';
import { RegisterDTO } from './dto/register.dto.js';
import { SessionService } from './session.service.js';
import { EmailOnlyDto, ResetPasswordDto, SetPasswordDto, VerifyMailDto } from './dto/auth-actions.dto.js';
import { PasswordResetService } from './password-reset.service.js';

@ApiTags('Auth')
@Controller('auth')
export class AuthController
{
    constructor(
        private readonly classicAuthService: ClassicAuthService,
        private readonly sessionService: SessionService,
        private readonly passwordResetService: PasswordResetService,
    ) {}

    @Public()
    @Post('register')
    @RateLimit(10, 60)
    @Header('Cache-Control', 'no-store')
    @ApiOperation({ summary: 'Register with email & password (sends verification mail)' })
    register(@Body() dto: RegisterDTO)
    {
        return this.classicAuthService.register(dto);
    }

    @Public()
    @Post('verify-email')
    @RateLimit(20, 60)
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Confirm email address with token received by mail' })
    verifyEmail(@Body() dto: VerifyMailDto)
    {
        return this.classicAuthService.verifyEmail(dto.token);
    }

    @Public()
    @Post('login')
    @RateLimit(15, 60)
    @HttpCode(HttpStatus.OK)
    @Header('Cache-Control', 'no-store')
    @ApiOperation({ summary: 'Login with email & password -> Access JWT + Refresh Token' })
    login(@Body() dto: LoginDto, @Req() req: Request)
    {
        return this.classicAuthService.login(dto, {
            ip: req.ip,
            userAgent: req.headers['user-agent'],
        });
    }

    @Public()
    @Post('refresh')
    @RateLimit(30, 60)
    @HttpCode(HttpStatus.OK)
    @Header('Cache-Control', 'no-store')
    @ApiOperation({ summary: 'Rotate refresh token and issue a fresh Access JWT' })
    refresh(@Body() dto: RefreshTokenDto, @Req() req: Request)
    {
        return this.sessionService.refresh(dto.refreshToken, {
            ip: req.ip,
            userAgent: req.headers['user-agent'],
        });
    }

    @Public()
    @Post('logout')
    @RateLimit(30, 60)
    @HttpCode(HttpStatus.NO_CONTENT)
    @ApiOperation({ summary: 'Revoke a single refresh token and optional active access JWT' })
    logout(@Body() dto: RefreshTokenDto, @Req() req: Request)
    {
        return this.sessionService.logout(dto.refreshToken, req.headers.authorization);
    }

    @Post('logout-all')
    @RateLimit(10, 60)
    @HttpCode(HttpStatus.NO_CONTENT)
    @ApiBearerAuth('access-token')
    @ApiOperation({ summary: 'Revoke all active refresh tokens and access JWTs of current user' })
    logoutAll(@CurrentUser() user: AuthUser)
    {
        return this.sessionService.logoutAll(user.id);
    }

    @Public()
    @Post('resend-verification')
    @RateLimit(5, 60)
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Resend verification email (anti-enumeration)' })
    resendVerification(@Body() dto: EmailOnlyDto)
    {
        return this.classicAuthService.resendVerification(dto.email);
    }

    @Public()
    @Post('forgot-password')
    @RateLimit(5, 60)
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Request password reset email (anti-enumeration)' })
    forgotPassword(@Body() dto: EmailOnlyDto)
    {
        return this.passwordResetService.forgotPassword(dto.email);
    }

    @Public()
    @Post('reset-password')
    @RateLimit(10, 60)
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Reset password using token and revoke all sessions' })
    resetPassword(@Body() dto: ResetPasswordDto)
    {
        return this.passwordResetService.resetPassword(dto.token, dto.newPassword);
    }

    @Post('set-password')
    @RateLimit(5, 60)
    @HttpCode(HttpStatus.OK)
    @Header('Cache-Control', 'no-store')
    @ApiBearerAuth('access-token')
    @ApiOperation({ summary: 'Set initial password (OAuth-only accounts) or change existing password' })
    setPassword(@CurrentUser() user: AuthUser, @Body() dto: SetPasswordDto)
    {
        return this.passwordResetService.setPassword(user.id, dto.newPassword, dto.currentPassword);
    }
}
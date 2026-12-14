/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   password-reset.service.ts                          :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: adnen <adnen@student.42.fr>                +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/07 03:00:29 by adnen             #+#    #+#             */
/*   Updated: 2026/12/07 04:17:05 by adnen            ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import {
    BadRequestException,
    ConflictException,
    Inject,
    Injectable,
    NotFoundException,
} from '@nestjs/common';
import { type ConfigType } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { createHash, randomBytes } from 'node:crypto';
import { DataSource, IsNull, Repository } from 'typeorm';
import authConfig from '../config/auth.config.js';
import { MailService } from '../mail/mail.service.js';
import { User } from '../users/entities/user.entity.js';
import { AuthToken, AuthTokenType } from './entities/auth-token.entity.js';
import { RefreshToken } from './entities/refresh-token.entity.js';
import { PasswordService } from './password.service.js';
import { SessionService } from './session.service.js';

@Injectable()
export class PasswordResetService
{
    constructor(
        @InjectRepository(User)
        private readonly usersRepo: Repository<User>,
        private readonly passwordService: PasswordService,
        private readonly sessionService: SessionService,
        private readonly mailService: MailService,
        private readonly dataSource: DataSource,
        @Inject(authConfig.KEY)
        private readonly config: ConfigType<typeof authConfig>,
    ) {}

    private sha256(raw: string): string
    {
        return createHash('sha256').update(raw).digest('hex');
    }

    // Exigence V.1 + anti-énumération : renvoie toujours 200 même si l'email n'existe pas
    async forgotPassword(rawEmail: string): Promise<{ message: string }>
    {
        const email = rawEmail.trim().toLowerCase();
        const user = await this.usersRepo.findOne({ where: { email } });

        if (user)
        {
            const rawToken = randomBytes(32).toString('hex');
            const expiresAt = new Date(Date.now() + this.config.passwordResetTtlMinutes * 60_000);

            await this.dataSource.transaction(async (manager) =>
            {
                await manager.update(
                    AuthToken,
                    { userId: user.id, type: AuthTokenType.PASSWORD_RESET, usedAt: IsNull() },
                    { usedAt: new Date() },
                );
                await manager.save(
                    AuthToken,
                    manager.create(AuthToken, {
                        userId: user.id,
                        type: AuthTokenType.PASSWORD_RESET,
                        tokenHash: this.sha256(rawToken),
                        expiresAt,
                        usedAt: null,
                    }),
                );
            });
            await this.mailService.sendPasswordReset(user.email, rawToken);
        }

        return { message: 'If an account matches this email, a reset link has been sent' };
    }

    // Change le mot de passe (Argon2id) et révoque TOUTES les sessions actives
    async resetPassword(rawToken: string, newPassword: string): Promise<{ message: string }>
    {
        const tokenHash = this.sha256(rawToken);

        // Pré-vérification rapide anti-DoS : évite de consommer Argon2id (19 MiB) sur un faux token
        const candidate = await this.dataSource.manager.findOne(AuthToken, {
            where: { tokenHash, type: AuthTokenType.PASSWORD_RESET },
            select: { id: true, usedAt: true, expiresAt: true },
        });
        if (!candidate || candidate.usedAt !== null || candidate.expiresAt <= new Date())
            throw new BadRequestException('Invalid or expired password reset token');

        const newPasswordHash = await this.passwordService.hashPassword(newPassword);

        const affectedUserId = await this.dataSource.transaction(async (manager) =>
        {
            // Verrou SQL FOR UPDATE : empêche une double consommation concurrente du token
            const row = await manager
                .createQueryBuilder(AuthToken, 't')
                .setLock('pessimistic_write')
                .where('t.tokenHash = :tokenHash AND t.type = :type', {
                    tokenHash,
                    type: AuthTokenType.PASSWORD_RESET,
                })
                .getOne();
            if (!row || row.usedAt !== null || row.expiresAt <= new Date())
                throw new BadRequestException('Invalid or expired password reset token');

            await manager.update(User, row.userId, {
                passwordHash: newPasswordHash,
                isEmailVerified: true,
            });
            await manager.update(AuthToken, row.id, { usedAt: new Date() });
            await manager.update(
                RefreshToken,
                { userId: row.userId, revokedAt: IsNull() },
                { revokedAt: new Date() },
            );
            return row.userId;
        });

        await this.sessionService.revokeAllAccessTokens(affectedUserId);
        return { message: 'Password updated successfully' };
    }

    // Permet à un compte 100 % OAuth de définir un 1er mot de passe, ou à un compte existant de le changer
    async setPassword(
        userId: string,
        newPassword: string,
        currentPassword?: string,
    ): Promise<{ message: string; sessionsRevoked: boolean }>
    {
        const existing = await this.usersRepo
            .createQueryBuilder('u')
            .addSelect('u.passwordHash')
            .where('u.id = :id', { id: userId })
            .getOne();
        if (!existing)
            throw new NotFoundException('User not found');

        const hadPasswordBefore = Boolean(existing.passwordHash);
        if (existing.passwordHash)
        {
            if (!currentPassword)
                throw new BadRequestException('Current password is required');
            const valid = await this.passwordService.verifyPassword(existing.passwordHash, currentPassword);
            if (!valid)
                throw new BadRequestException('Current password is incorrect');
        }

        const newPasswordHash = await this.passwordService.hashPassword(newPassword);

        const sessionsRevoked = await this.dataSource.transaction(async (manager) =>
        {
            const row = await manager
                .createQueryBuilder(User, 'u')
                .setLock('pessimistic_write')
                .addSelect('u.passwordHash')
                .where('u.id = :id', { id: userId })
                .getOne();
            if (!row)
                throw new NotFoundException('User not found');

            const hasPasswordNow = Boolean(row.passwordHash);
            if (!hadPasswordBefore && hasPasswordNow)
                throw new ConflictException('Password was already set; provide currentPassword to change it');

            await manager.update(User, row.id, { passwordHash: newPasswordHash });
            if (hasPasswordNow)
            {
                await manager.update(
                    RefreshToken,
                    { userId: row.id, revokedAt: IsNull() },
                    { revokedAt: new Date() },
                );
                return true;
            }
            return false;
        });

        if (sessionsRevoked)
        {
            await this.sessionService.revokeAllAccessTokens(userId);
            return { message: 'Password updated successfully', sessionsRevoked: true };
        }
        return { message: 'Password set successfully', sessionsRevoked: false };
    }
}
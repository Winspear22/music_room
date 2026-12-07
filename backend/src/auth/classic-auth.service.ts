/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   classic-auth.service.ts                            :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: adnen <adnen@student.42.fr>                +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/07 02:59:29 by adnen             #+#    #+#             */
/*   Updated: 2026/12/07 04:17:30 by adnen            ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  UnauthorizedException,
  ForbiddenException,
} from '@nestjs/common';
import { type ConfigType } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { createHash, randomBytes } from 'node:crypto';
import { DataSource, IsNull, Raw, Repository } from 'typeorm';
import authConfig from '../config/auth.config.js';
import { MailService } from '../mail/mail.service.js';
import { User } from '../users/entities/user.entity.js';
import { toProfileResponse } from '../users/mappers/user-profile.mapper.js';
import { type RegisterDTO } from './dto/register.dto.js';
import { AuthToken, AuthTokenType } from './entities/auth-token.entity.js';
import { PasswordService } from './password.service.js';
import { type LoginDto } from './dto/login.dto.js';
import { type AuthTokensResponse, type SessionMeta, SessionService } from './session.service.js';

@Injectable()
export class ClassicAuthService
{
    constructor(
        @InjectRepository(User) private readonly usersRepo: Repository<User>,
        private readonly passwordService: PasswordService,
        private readonly mailService: MailService,
        private readonly dataSource: DataSource,
        private readonly sessionService: SessionService,
        @Inject(authConfig.KEY) private readonly config: ConfigType<typeof authConfig>,
    ) {}

    // On ne stock JAMAIS de mail en claire dans la BDD, on stock le hash
    // du mail, pour vérifier un mail, il faut le hasher et comparer les hash
    private sha256(raw: string): string
    {
        return createHash('sha256').update(raw).digest('hex');
    }

    async register(dto: RegisterDTO)
    {
        const email = dto.email.trim().toLowerCase();
        const username = dto.username.trim();

        // 1. Refuse si email ou username déjà utilisé (409 Conflict) — pseudo insensible à la casse
        const existing = await this.usersRepo.findOne({
            where: [
                { email },
                { username: Raw((alias) => `LOWER(${alias}) = LOWER(:username)`, { username }) },
            ],
            select: { id: true, email: true, username: true },
        });
        if (existing)
        {
            if (existing.email === email)
                throw new ConflictException('Email is already registered');
            else
                throw new ConflictException('Username is already taken');
        }

        // 2. Hash Argon2id + code aléatoire (64 caractères hex) pour le mail
        const passwordHash = await this.passwordService.hashPassword(dto.password);
        const rawToken = randomBytes(32).toString('hex');
        const expiresAt = new Date(Date.now() + this.config.emailVerificationTtlHours * 3600_000);

        // 3. Transaction SQL : soit User ET AuthToken sont créés, soit aucun des deux
        const user = await this.dataSource.transaction(async (manager) => {
            const savedUser = await manager.save(
                User,
                manager.create(User, { email, username, passwordHash, isEmailVerified: false }),
            );
            await manager.save(
                AuthToken,
                manager.create(AuthToken, {
                    userId: savedUser.id,
                    type: AuthTokenType.EMAIL_VERIFICATION,
                    tokenHash: this.sha256(rawToken),
                    expiresAt,
                    usedAt: null,
                }),
            );
            return savedUser;
        });

        // 4. Envoi dans Mailpit + retour du profil filtré (zéro fuite de passwordHash)
        await this.mailService.sendEmailVerification(user.email, rawToken);
        return toProfileResponse(user, 'self');
    }

    async verifyEmail(rawToken: string): Promise<{ message: string}>
    {
        const tokenHash = this.sha256(rawToken);
        
        await this.dataSource.transaction(async (manager) =>
        {
            // Verrou SQL FOR UPDATE : empêche deux requêtes simultanées de consommer le même token
            const row = await manager
                .createQueryBuilder(AuthToken, 't')
                .setLock('pessimistic_write')
                .where('t.tokenHash = :tokenHash AND t.type = :type', {
                    tokenHash,
                    type: AuthTokenType.EMAIL_VERIFICATION,
                })
                .getOne();
            if (!row || row.usedAt !== null || row.expiresAt <= new Date())
                throw new BadRequestException('Invalid or expired verification token');

            // Usage unique : on remplit usedAt et on active le compte
            await manager.update(AuthToken, row.id, { usedAt: new Date() });
            await manager.update(User, row.userId, { isEmailVerified: true });
        });
        return { message: 'Email verified successfully' };
    }

    async login(dto: LoginDto, meta: SessionMeta): Promise<AuthTokensResponse>
    {
        const email = dto.email.trim().toLowerCase();
        // passwordHash a select: false dans User -> on le demande explicitement
        const user = await this.usersRepo
          .createQueryBuilder('u')
          .addSelect('u.passwordHash')
          .where('u.email = :email', { email })
          .getOne();
        if (!user || !user.passwordHash)
          throw new UnauthorizedException('Invalid credentials');

        const valid = await this.passwordService.verifyPassword(user.passwordHash, dto.password);
        if (!valid)
          throw new UnauthorizedException('Invalid credentials');

        if (!user.isEmailVerified)
          throw new ForbiddenException('Email address is not verified');

        return this.sessionService.issueTokens(user, meta);
    }

    async resendVerification(rawEmail: string): Promise<{ message: string }>
    {
        const email = rawEmail.trim().toLowerCase();
        const user = await this.usersRepo.findOne({ where: { email } });

        if (user && !user.isEmailVerified)
        {
            const rawToken = randomBytes(32).toString('hex');
            const expiresAt = new Date(Date.now() + this.config.emailVerificationTtlHours * 3600_000);

            await this.dataSource.transaction(async (manager) =>
            {
                await manager.update(
                    AuthToken,
                    { userId: user.id, type: AuthTokenType.EMAIL_VERIFICATION, usedAt: IsNull() },
                    { usedAt: new Date() },
                );
                await manager.save(
                    AuthToken,
                    manager.create(AuthToken, {
                        userId: user.id,
                        type: AuthTokenType.EMAIL_VERIFICATION,
                        tokenHash: this.sha256(rawToken),
                        expiresAt,
                        usedAt: null,
                    }),
                );
            });
            await this.mailService.sendEmailVerification(user.email, rawToken);
        }

        return { message: 'If an unverified account exists, a new email has been sent' };
    }
}
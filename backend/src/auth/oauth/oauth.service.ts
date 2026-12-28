/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   oauth.service.ts                                   :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: adnen <adnen@student.42.fr>                +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/07 03:19:28 by adnen             #+#    #+#             */
/*   Updated: 2026/12/07 04:44:13 by adnen            ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import {
    BadRequestException,
    ConflictException,
    ForbiddenException,
    Inject,
    Injectable,
    Logger,
    NotFoundException,
    UnauthorizedException,
} from '@nestjs/common';
import { type ConfigType } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { randomBytes } from 'node:crypto';
import { DataSource, Not, Raw, Repository } from 'typeorm';
import authConfig from '../../config/auth.config.js';
import { RedisService } from '../../redis/redis.service.js';
import { User } from '../../users/entities/user.entity.js';
import { OAuthAccount, type OAuthProvider } from '../entities/oauth-account.entity.js';
import { type AuthTokensResponse, type SessionMeta, SessionService } from '../session.service.js';
import { type OAuthProfile, type OAuthProviderStrategy } from './oauth-provider.interface.js';
import {
    CODE_CHALLENGE_RE,
    isAllowedMobileRedirectUri,
    isUniqueViolation,
    normalizeEmail,
    parseJsonObject,
    sanitizeAvatarUrl,
    STATE_RE,
    toOAuthErrorCode,
    truncate,
    UUID_RE,
    verifyPkce,
} from './oauth.utils.js';

export interface OAuthStatePayload
{
    provider: OAuthProvider;
    mode: 'login' | 'link';
    userId?: string;
    clientType: 'web' | 'mobile';
    codeChallenge: string;
    mobileRedirectUri?: string;
}

// Résultat en attente stocké 60s derrière l'OTC, récupérable UNIQUEMENT avec le code_verifier PKCE
interface PendingLogin
{
    kind: 'login';
    userId: string;
    codeChallenge: string;
}

interface PendingLink
{
    kind: 'link';
    userId: string;
    codeChallenge: string;
    provider: OAuthProvider;
    providerUserId: string;
    providerEmail: string | null;
}

type PendingResult = PendingLogin | PendingLink;

export interface OAuthCallbackResult
{
    mode: 'login' | 'link';
    clientType: 'web' | 'mobile';
    mobileRedirectUri?: string;
    otc?: string;
    error?: string;
}

const MAX_CREATE_ATTEMPTS = 3;

@Injectable()
export class OAuthService
{
    private readonly logger = new Logger(OAuthService.name);
    private readonly strategies = new Map<OAuthProvider, OAuthProviderStrategy>();

    constructor(
        @InjectRepository(OAuthAccount)
        private readonly oauthRepo: Repository<OAuthAccount>,
        @InjectRepository(User)
        private readonly usersRepo: Repository<User>,
        private readonly sessionService: SessionService,
        private readonly redisService: RedisService,
        private readonly dataSource: DataSource,
        @Inject(authConfig.KEY)
        private readonly config: ConfigType<typeof authConfig>,
    ) {}

    registerStrategy(strategy: OAuthProviderStrategy): void
    {
        this.strategies.set(strategy.provider, strategy);
    }

    private getStrategy(provider: string): OAuthProviderStrategy
    {
        const strategy = this.strategies.get(provider as OAuthProvider);
        if (!strategy)
            throw new BadRequestException(`Unsupported OAuth provider: ${provider}`);
        return strategy;
    }

    // Génère un state anti-CSRF (5 min dans Redis) lié au code_challenge PKCE du client
    async buildAuthorizationUrl(
        provider: string,
        payload: Omit<OAuthStatePayload, 'provider' | 'codeChallenge' | 'mobileRedirectUri'>,
        codeChallenge: unknown,
        mobileRedirectUri?: unknown,
    ): Promise<string>
    {
        const strategy = this.getStrategy(provider);
        const state = randomBytes(24).toString('hex');
        const url = strategy.getAuthorizationUrl(state, payload.mode);

        if (typeof codeChallenge !== 'string' || !CODE_CHALLENGE_RE.test(codeChallenge))
            throw new BadRequestException('Missing or invalid code_challenge (PKCE S256, base64url, 43 chars)');

        let validatedMobileRedirect: string | undefined;
        if (payload.clientType === 'mobile' && mobileRedirectUri !== undefined && mobileRedirectUri !== '')
        {
            if (
                typeof mobileRedirectUri !== 'string'
                || !isAllowedMobileRedirectUri(
                    mobileRedirectUri,
                    this.config.mobileDeepLinkUrl,
                    this.config.allowExpoGoRedirect,
                )
            )
            {
                throw new BadRequestException('Invalid mobile redirect_uri');
            }
            validatedMobileRedirect = mobileRedirectUri.trim();
        }

        const stateData: OAuthStatePayload = {
            ...payload,
            provider: strategy.provider,
            codeChallenge,
            ...(validatedMobileRedirect ? { mobileRedirectUri: validatedMobileRedirect } : {}),
        };
        await this.redisService.set(`oauth:state:${state}`, JSON.stringify(stateData), 300);
        return url;
    }

    // Retour de Google / Facebook / 42 : ne délivre JAMAIS de token ici, seulement un OTC 60s
    async handleCallback(
        provider: string,
        code: unknown,
        state: unknown,
        oauthError: unknown,
    ): Promise<OAuthCallbackResult>
    {
        const strategy = this.getStrategy(provider);

        let stateKey: string | null = null;
        if (typeof state === 'string' && state.trim())
            stateKey = state.trim();

        if (oauthError !== undefined || typeof code !== 'string' || !code.trim() || stateKey === null)
        {
            // On brûle quand même le state pour qu'il ne soit pas rejouable
            if (stateKey !== null)
            {
                const burned = await this.consumeState(stateKey);
                if (burned)
                {
                    if (burned.provider !== strategy.provider)
                        throw new UnauthorizedException('OAuth provider mismatch');
                    let errorCode = 'bad_request';
                    if (oauthError !== undefined)
                        errorCode = 'access_denied';
                    return {
                        mode: burned.mode,
                        clientType: burned.clientType,
                        mobileRedirectUri: burned.mobileRedirectUri,
                        error: errorCode,
                    };
                }
            }
            throw new BadRequestException('Missing or invalid OAuth code or state');
        }

        // Lecture + suppression atomique (Redis GETDEL) -> 1 seule utilisation possible !
        const stateData = await this.consumeState(stateKey);
        if (!stateData)
            throw new UnauthorizedException('Invalid or expired OAuth state');
        if (stateData.provider !== strategy.provider)
            throw new UnauthorizedException('OAuth provider mismatch');

        // À partir d'ici on sait où renvoyer l'utilisateur : toute erreur devient une redirection ?error=
        try
        {
            const profile = await strategy.exchangeCodeForProfile(code.trim());
            const pending = await this.buildPendingResult(stateData, profile);
            const otc = randomBytes(32).toString('hex');
            await this.redisService.set(`oauth:otc:${otc}`, JSON.stringify(pending), 60);
            return {
                mode: stateData.mode,
                clientType: stateData.clientType,
                mobileRedirectUri: stateData.mobileRedirectUri,
                otc,
            };
        }
        catch (err)
        {
            const errorCode = toOAuthErrorCode(err);
            if (errorCode === 'server_error')
            {
                let detail = String(err);
                if (err instanceof Error && err.stack)
                    detail = err.stack;
                this.logger.error('Unexpected OAuth callback failure', detail);
            }
            return {
                mode: stateData.mode,
                clientType: stateData.clientType,
                mobileRedirectUri: stateData.mobileRedirectUri,
                error: errorCode,
            };
        }
    }

    private async consumeState(stateKey: string): Promise<OAuthStatePayload | null>
    {
        if (!STATE_RE.test(stateKey))
            return null;
        const raw = await this.redisService.getdel(`oauth:state:${stateKey}`);
        if (!raw)
            return null;

        const data = parseJsonObject<OAuthStatePayload>(raw);
        if (!data || typeof data.codeChallenge !== 'string')
            return null;
        if (data.mode !== 'login' && data.mode !== 'link')
            return null;
        if (data.clientType !== 'web' && data.clientType !== 'mobile')
            return null;
        if (
            data.mobileRedirectUri !== undefined
            && (
                typeof data.mobileRedirectUri !== 'string'
                || !isAllowedMobileRedirectUri(
                    data.mobileRedirectUri,
                    this.config.mobileDeepLinkUrl,
                    this.config.allowExpoGoRedirect,
                )
            )
        )
        {
            return null;
        }
        return data;
    }

    private async buildPendingResult(stateData: OAuthStatePayload, profile: OAuthProfile): Promise<PendingResult>
    {
        if (profile.providerUserId.length > 255)
            throw new BadRequestException(`${profile.provider} user id is too long`);

        // Mode LINK : la liaison n'est faite qu'à la confirmation, avec le JWT du VRAI propriétaire
        if (stateData.mode === 'link')
        {
            if (!stateData.userId)
                throw new UnauthorizedException('Missing user context for linking');
            const providerEmail = normalizeEmail(profile.email);
            if (providerEmail && providerEmail.length > 255)
                throw new BadRequestException(`${profile.provider} email address is too long`);
            return {
                kind: 'link',
                userId: stateData.userId,
                codeChallenge: stateData.codeChallenge,
                provider: profile.provider,
                providerUserId: profile.providerUserId,
                providerEmail,
            };
        }

        const user = await this.resolveOrCreateUser(profile);
        return { kind: 'login', userId: user.id, codeChallenge: stateData.codeChallenge };
    }

    // Récupère le résultat en attente : OTC à usage unique + preuve PKCE obligatoire
    private async consumePending<K extends PendingResult['kind']>(
        otc: string,
        codeVerifier: string,
        kind: K,
    ): Promise<Extract<PendingResult, { kind: K }>>
    {
        const raw = await this.redisService.getdel(`oauth:otc:${otc}`);
        if (!raw)
            throw new UnauthorizedException('Invalid or expired exchange code');

        const pending = parseJsonObject<PendingResult>(raw);
        if (!pending || pending.kind !== kind || typeof pending.codeChallenge !== 'string')
            throw new UnauthorizedException('Invalid or expired exchange code');
        if (typeof pending.userId !== 'string' || !UUID_RE.test(pending.userId))
            throw new UnauthorizedException('Invalid or expired exchange code');
        if (!verifyPkce(codeVerifier, pending.codeChallenge))
            throw new UnauthorizedException('Invalid code_verifier');
        return pending as Extract<PendingResult, { kind: K }>;
    }

    // Web + mobile : le client échange son OTC (60s, usage unique) + code_verifier contre JWT + Refresh Token
    async exchangeLoginCode(otc: string, codeVerifier: string, meta: SessionMeta): Promise<AuthTokensResponse>
    {
        const pending = await this.consumePending(otc, codeVerifier, 'login');
        const user = await this.usersRepo.findOne({ where: { id: pending.userId } });
        if (!user)
            throw new NotFoundException('User not found');
        return this.sessionService.issueTokens(user, meta);
    }

    // Anti Link-CSRF : seul le compte qui a démarré la liaison peut la confirmer
    async confirmLink(userId: string, otc: string, codeVerifier: string): Promise<{ linked: OAuthProvider }>
    {
        const pending = await this.consumePending(otc, codeVerifier, 'link');
        if (pending.userId !== userId)
            throw new ForbiddenException('This link request belongs to another account');
        await this.linkAccountToUser(pending);
        return { linked: pending.provider };
    }

    private async linkAccountToUser(link: PendingLink): Promise<void>
    {
        await this.dataSource.transaction(async (manager) =>
        {
            // Verrou sur le user : bloque une suppression ou une 2e liaison concurrente
            const user = await manager
                .createQueryBuilder(User, 'u')
                .setLock('pessimistic_write')
                .where('u.id = :id', { id: link.userId })
                .getOne();
            if (!user)
                throw new NotFoundException('User not found');

            const alreadyLinked = await manager.findOne(OAuthAccount, {
                where: { provider: link.provider, providerUserId: link.providerUserId },
            });
            if (alreadyLinked)
            {
                if (alreadyLinked.userId === link.userId)
                    return;
                throw new ConflictException(`This ${link.provider} account is already linked to another user`);
            }

            const userHasProvider = await manager.findOne(OAuthAccount, {
                where: { userId: link.userId, provider: link.provider },
            });
            if (userHasProvider)
                throw new ConflictException(`You already have a ${link.provider} account linked`);

            await manager.save(
                OAuthAccount,
                manager.create(OAuthAccount, {
                    userId: link.userId,
                    provider: link.provider,
                    providerUserId: link.providerUserId,
                    providerEmail: link.providerEmail,
                }),
            );
        });
    }

    private async findLinkedUser(profile: OAuthProfile): Promise<User | null>
    {
        const existingLink = await this.oauthRepo.findOne({
            where: { provider: profile.provider, providerUserId: profile.providerUserId },
            relations: { user: true },
        });
        if (!existingLink)
            return null;
        return existingLink.user;
    }

    private async resolveOrCreateUser(profile: OAuthProfile, attempt = 1): Promise<User>
    {
        const linkedUser = await this.findLinkedUser(profile);
        if (linkedUser)
            return linkedUser;

        const email = normalizeEmail(profile.email);
        if (!email)
            throw new BadRequestException(`${profile.provider} did not return an email address`);
        if (email.length > 255)
            throw new BadRequestException(`${profile.provider} email address is too long`);
        if (!profile.emailVerified)
            throw new UnauthorizedException(`${profile.provider} email address is not verified`);

        // Anti Pre-Hijacking : pas de fusion silencieuse avec un compte VÉRIFIÉ existant
        const collision = await this.usersRepo.findOne({
            where: { email },
            select: { id: true, isEmailVerified: true },
        });
        if (collision && collision.isEmailVerified)
        {
            throw new ConflictException(
                'An account already exists with this email. Log in first and link your account from your profile.',
            );
        }

        const username = await this.generateUniqueUsername(profile.usernameSuggestion, profile.provider);

        try
        {
            return await this.dataSource.transaction(async (manager) =>
            {
                // Squat d'email jamais vérifié (impossible de s'y connecter) : le provider prouve
                // que l'email appartient à cette personne -> on supprime le compte fantôme
                if (collision)
                    await manager.delete(User, { id: collision.id, isEmailVerified: false });

                const user = await manager.save(
                    User,
                    manager.create(User, {
                        email,
                        username,
                        passwordHash: null,
                        isEmailVerified: true,
                        displayName: truncate(profile.displayName, 120) ?? username,
                        avatarUrl: sanitizeAvatarUrl(profile.avatarUrl),
                    }),
                );
                await manager.save(
                    OAuthAccount,
                    manager.create(OAuthAccount, {
                        userId: user.id,
                        provider: profile.provider,
                        providerUserId: profile.providerUserId,
                        providerEmail: email,
                    }),
                );
                return user;
            });
        }
        catch (err)
        {
            // Double onglet ou pseudo pris au même instant : on relit l'état puis on réessaie
            if (!isUniqueViolation(err) || attempt >= MAX_CREATE_ATTEMPTS)
                throw err;
            return this.resolveOrCreateUser(profile, attempt + 1);
        }
    }

    // Insensible à la casse : "CaseUser" bloque "caseuser"
    private async isUsernameTaken(username: string): Promise<boolean>
    {
        const count = await this.usersRepo.count({
            where: { username: Raw((alias) => `LOWER(${alias}) = LOWER(:username)`, { username }) },
        });
        return count > 0;
    }

    private async generateUniqueUsername(raw: string, provider: string): Promise<string>
    {
        let clean = raw.replace(/[^a-zA-Z0-9_]/g, '').slice(0, 24);
        if (clean.length < 3)
            clean = `${clean || 'user'}_${provider}`.slice(0, 24);
        if (!(await this.isUsernameTaken(clean)))
            return clean;

        const withSuffix = `${clean}_${provider}`.slice(0, 30);
        if (!(await this.isUsernameTaken(withSuffix)))
            return withSuffix;

        return `${clean.slice(0, 20)}_${randomBytes(3).toString('hex')}`;
    }

    async getLinkedProviders(userId: string): Promise<OAuthProvider[]>
    {
        const rows = await this.oauthRepo.find({
            where: { userId },
            select: { provider: true },
        });
        return rows.map((row) => row.provider);
    }

    // Garde-fou anti-lockout avec verrou SQL FOR UPDATE (impossible de délier le dernier moyen en parallèle)
    async unlinkProvider(userId: string, provider: string): Promise<void>
    {
        const strategy = this.getStrategy(provider);

        await this.dataSource.transaction(async (manager) =>
        {
            const user = await manager
                .createQueryBuilder(User, 'u')
                .setLock('pessimistic_write')
                .addSelect('u.passwordHash')
                .where('u.id = :id', { id: userId })
                .getOne();

            if (!user)
                throw new NotFoundException('User not found');

            const link = await manager.findOne(OAuthAccount, {
                where: { userId, provider: strategy.provider },
            });
            if (!link)
                throw new NotFoundException(`No ${strategy.provider} account linked`);

            const otherLinksCount = await manager.count(OAuthAccount, {
                where: { userId, provider: Not(strategy.provider) },
            });
            if (!user.passwordHash && otherLinksCount === 0)
                throw new BadRequestException('Cannot unlink your only login method; set a password first');

            await manager.delete(OAuthAccount, link.id);
        });
    }
}

/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   mail.service.ts                                    :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: adnen <adnen@student.42.fr>                +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/01 03:38:35 by adnen             #+#    #+#             */
/*   Updated: 2026/12/01 03:48:09 by adnen            ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import { Inject, Injectable, Logger } from '@nestjs/common';
import { type ConfigType } from '@nestjs/config';
// On importe directement `createTransport` (export nommé compatible ESM + TypeScript strict)
import { createTransport, type Transporter } from 'nodemailer';
import mailConfig from '../config/mail.config.js';

@Injectable()
export class MailService
{
    // Logger intégré à NestJS pour tracer les envois (sans afficher le token !)
    private readonly logger = new Logger(MailService.name);
    // Le "transporter" est l'objet Nodemailer qui sait parler au serveur SMTP
    private readonly transporter: Transporter;
    private readonly from: string;
    private readonly frontendUrl: string;

    constructor(
        @Inject(mailConfig.KEY) // On injecte le tiroire typé 'mail' crée dans l'exercice 01 (host, port, from)
        private readonly config: ConfigType<typeof mailConfig>
    )
    {
        this.from = config.from;
        const parsedFrontend = new URL(config.frontendUrl);
        if (parsedFrontend.protocol !== 'http:' && parsedFrontend.protocol !== 'https:')
            throw new Error('FRONTEND_URL must use http or https scheme');
        this.frontendUrl = config.frontendUrl.replace(/\/+$/, '');
        this.transporter = createTransport(
        {
            host: config.host,
            port: config.port,
            secure: false,
        });
    }

    async sendEmailVerification(to: string, token: string): Promise<void>
    {
        const safeToken = this.escapeHtml(token);
        const link = `${this.frontendUrl}/verify-email?token=${encodeURIComponent(token)}`;
        const safeLink = this.escapeHtml(link);

        await this.transporter.sendMail({
            from: this.from,
            to,
            subject: 'Music Room — Vérifie ton adresse email',
            text: `Bienvenue sur Music Room !\n\nValide ton compte en 1 clic : ${link}\n\nOu utilise ce code (valable 24h) : ${token}`,
            html: `
                <h2>Bienvenue sur Music Room !</h2>
                <p>Merci pour ton inscription. Clique sur le bouton ci-dessous pour activer ton compte :</p>
                <p><a href="${safeLink}" rel="noopener noreferrer" style="display:inline-block;padding:10px 18px;background:#111827;color:#fff;text-decoration:none;border-radius:6px;font-weight:600;">Vérifier mon email</a></p>
                <p>Ou copie ce code dans l'application mobile :</p>
                <p><strong><code>${safeToken}</code></strong></p>
                <p>Ce lien expire dans 24 heures.</p>
            `,
        });

        // On logue uniquement le destinataire, JAMAIS le token secret dans les logs !
        this.logger.log(`Verification email sent to ${to}`);
    }

    /**
    * Email de réinitialisation de mot de passe (exigence V.1).
    */
    async sendPasswordReset(to: string, token: string): Promise<void>
    {
        const safeToken = this.escapeHtml(token);
        const link = `${this.frontendUrl}/reset-password?token=${encodeURIComponent(token)}`;
        const safeLink = this.escapeHtml(link);

        await this.transporter.sendMail({
            from: this.from,
            to,
            subject: 'Music Room — Réinitialisation de mot de passe',
            text: `Tu as demandé à changer ton mot de passe.\n\nLien direct (valable 15 min) : ${link}\n\nOu utilise ce code : ${token}`,
            html: `
                <h2>Réinitialisation de mot de passe</h2>
                <p>Clique ci-dessous dans les 15 prochaines minutes pour choisir un nouveau mot de passe :</p>
                <p><a href="${safeLink}" rel="noopener noreferrer" style="display:inline-block;padding:10px 18px;background:#111827;color:#fff;text-decoration:none;border-radius:6px;font-weight:600;">Réinitialiser mon mot de passe</a></p>
                <p>Ou copie ce code dans l'application mobile :</p>
                <p><strong><code>${safeToken}</code></strong></p>
                <p>Si tu n'es pas à l'origine de cette demande, ignore simplement cet email.</p>
            `,
        });

        this.logger.log(`Password reset email sent to ${to}`);
    }

    // Petite protection anti-injection HTML (XSS dans les emails)
    private escapeHtml(value: string): string
    {
        return value
            .replaceAll('&', '&amp;')
            .replaceAll('<', '&lt;')
            .replaceAll('>', '&gt;')
            .replaceAll('"', '&quot;')
            .replaceAll("'", '&#39;');
    }

    
}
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

    constructor(
        @Inject(mailConfig.KEY) // On injecte le tiroire typé 'mail' crée dans l'exercice 01 (host, port, from)
        private readonly config: ConfigType<typeof mailConfig>
    )
    {
        this.from = config.from;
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

        await this.transporter.sendMail({
            from: this.from,
            to,
            subject: 'Music Room — Vérifie ton adresse email',
            text: `Bienvenue sur Music Room !\n\nVoici ton code de validation (valable 24h) : ${token}`,
            html: `
                <h2>Bienvenue sur Music Room !</h2>
                <p>Merci pour ton inscription. Utilise ce code pour activer ton compte :</p>
                <p><strong><code>${safeToken}</code></strong></p>
                <p>Ce code expire dans 24 heures.</p>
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
        await this.transporter.sendMail({
            from: this.from,
            to,
            subject: 'Music Room — Réinitialisation de mot de passe',
            text: `Tu as demandé à changer ton mot de passe.\n\nCode de réinitialisation (valable 15 min) : ${token}`,
            html: `
                <h2>Réinitialisation de mot de passe</h2>
                <p>Utilise ce code dans les 15 prochaines minutes pour choisir un nouveau mot de passe :</p>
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
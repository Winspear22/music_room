/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   auth-token.entity.ts                               :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: adnen <adnen@student.42.fr>                +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/06 03:55:44 by adnen             #+#    #+#             */
/*   Updated: 2026/12/06 04:09:20 by adnen            ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { User } from '../../users/entities/user.entity.js';

export enum AuthTokenType
{
    EMAIL_VERIFICATION = 'EMAIL_VERIFICATION',
    PASSWORD_RESET = 'PASSWORD_RESET'
}

@Entity('auth_tokens')
export class AuthToken
{
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    @Column({ type: 'uuid' })
    userId!: string;

    // Si l'utilisateur est supprimé, ses tickets email/reset sont supprimés en cascade
    @ManyToOne(() => User, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'userId' })
    user!: User;

    @Column({ type: 'enum', enum: AuthTokenType })
    type!: AuthTokenType;

    // Empreinte SHA-256 (64 caractères hex) : on ne stocke JAMAIS le token brut en base
    @Column({ type: 'varchar', length: 64, unique: true })
    tokenHash!: string;

    @Column({ type: 'timestamptz' })
    expiresAt!: Date;

    // null = jamais utilisé ; Date = déjà consommé (usage unique garanti)
    @Column({ type: 'timestamptz', nullable: true })
    usedAt!: Date | null;

    @CreateDateColumn({ type: 'timestamptz' })
    createdAt!: Date;
}
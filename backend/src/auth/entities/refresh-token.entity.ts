/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   refresh-token.entity.ts                            :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: adnen <adnen@student.42.fr>                +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/06 03:55:59 by adnen             #+#    #+#             */
/*   Updated: 2026/12/06 04:12:24 by adnen            ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import {
    Column,
    CreateDateColumn,
    Entity,
    Index,
    JoinColumn,
    ManyToOne,
    PrimaryGeneratedColumn,
} from 'typeorm';
import { User } from '../../users/entities/user.entity.js';

@Entity('refresh_tokens')
export class RefreshToken
{
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    // Indexé pour accélérer logoutAll (révoquer toutes les sessions d'un user)
    @Index()
    @Column({ type: 'uuid' })
    userId!: string;

    @ManyToOne(() => User, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'userId' })
    user!: User;

    // Hash SHA-256 du refresh token brut (jamais stocké en clair en BDD)
    @Column({ type: 'varchar', length: 64, unique: true })
    tokenHash!: string;

    // Identifie toute la chaîne de rotations issue d'un même login (anti-vol de session V.6)
    @Index()
    @Column({ type: 'uuid' })
    familyId!: string;

    // UUID du nouveau RefreshToken qui a remplacé celui-ci lors de la rotation (traçabilité)
    @Column({ type: 'uuid', nullable: true })
    replacedByTokenId!: string | null;

    // null = actif ; Date = révoqué (tourné, logout, ou vol détecté)
    @Column({ type: 'timestamptz', nullable: true })
    revokedAt!: Date | null;

    @Column({ type: 'timestamptz' })
    expiresAt!: Date;

    // Métadonnées de session utiles pour l'audit / affichage des appareils connectés
    @Column({ type: 'varchar', length: 255, nullable: true })
    userAgent!: string | null;

    @Column({ type: 'varchar', length: 45, nullable: true })
    ip!: string | null;

    @CreateDateColumn({ type: 'timestamptz' })
    createdAt!: Date;
}
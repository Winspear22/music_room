/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   user.entity.ts                                     :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: adnen <adnen@student.42.fr>                +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/03 02:42:19 by adnen             #+#    #+#             */
/*   Updated: 2026/12/03 02:53:32 by adnen            ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import { Exclude } from 'class-transformer';
import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

export interface FriendsInfo
{
    city?: string;
    birthDate?: string;
    instagramHandle?: string;
    favoriteVenue?: string;
}

export interface PrivateInfo
{
    phoneNumber?: string;
    personalAddress?: string;
}

export interface MusicPreferences
{
    genres?: string[];
    artists?: string[];
    moods?: string[];
}

@Entity('users')
export class User
{
    @PrimaryGeneratedColumn('uuid')
    id!: string;
    
    @Column({ type: 'varchar', length: 255, unique: true })
    email!: string;

    @Column({ type: 'varchar', length: 50, unique: true })
    username!: string;

    // Double verrou de sécurité (V.6) :
    // 1) select: false -> TypeORM ne charge JAMAIS passwordHash par défaut dans un find/findOne
    // 2) @Exclude()    -> ClassSerializerInterceptor le supprime si une entité User est sérialisée en JSON
    // 3) nullable: true -> Un compte créé via Google/Facebook/42 n'a pas de mot de passe local
    // IMPORTANT TypeORM 1.1.3 + TS strict : toujours préciser type: 'text' sur un champ `string | null`
    @Exclude()
    @Column({ type: 'text', nullable: true, select: false })
    passwordHash!: string | null;

    // Exigence V.1 : validation d'email obligatoire pour les comptes email/mot de passe
    @Column({ type: 'boolean', default: false })
    isEmailVerified!: boolean;

    // === NIVEAU 1 (V.1) : Informations publiques (visibles par tous) ===
    @Column({ type: 'varchar', length: 120, nullable: true })
    displayName!: string | null;

    @Column({ type: 'text', nullable: true })
    avatarUrl!: string | null;

    @Column({ type: 'varchar', length: 500, nullable: true })
    bio!: string | null;

    // === NIVEAU 2 (V.1) : Informations réservées aux amis ===
    // Syntaxe default: () => "'{}'" -> évite les faux positifs lors de migration:generate
    @Column({ type: 'jsonb', default: () => "'{}'" })
    friendsInfo!: FriendsInfo;

    // === NIVEAU 3 (V.1) : Informations privées (moi uniquement) ===
    @Column({ type: 'jsonb', default: () => "'{}'" })
    privateInfo!: PrivateInfo;

    // === NIVEAU 4 (V.1) : Préférences musicales ===
    @Column({ type: 'jsonb', default: () => "'{}'" })
    musicPreferences!: MusicPreferences;

    @CreateDateColumn({ type: 'timestamptz' })
    createdAt!: Date;

    @UpdateDateColumn({ type: 'timestamptz' })
    updatedAt!: Date;
}
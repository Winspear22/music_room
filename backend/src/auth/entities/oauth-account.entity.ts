/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   oauth-account.entity.ts                            :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: adnen <adnen@student.42.fr>                +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/07 03:15:49 by adnen             #+#    #+#             */
/*   Updated: 2026/12/07 04:43:12 by adnen            ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import {
    Column,
    CreateDateColumn,
    Entity,
    JoinColumn,
    ManyToOne,
    PrimaryGeneratedColumn,
    Unique,
} from 'typeorm';
import { User } from '../../users/entities/user.entity.js';

export type OAuthProvider = 'google' | 'facebook' | '42';

@Entity('oauth_accounts')
// Un compte externe (ex: google:12345) ne peut appartenir qu'à UN seul user Music Room
@Unique(['provider', 'providerUserId'])
// Un user Music Room ne peut lier qu'UN seul compte par provider
@Unique(['userId', 'provider'])
export class OAuthAccount
{
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    @Column({ type: 'uuid' })
    userId!: string;

    @ManyToOne(() => User, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'userId' })
    user!: User;

    @Column({ type: 'varchar', length: 20 })
    provider!: OAuthProvider;

    @Column({ type: 'varchar', length: 255 })
    providerUserId!: string;

    @Column({ type: 'varchar', length: 255, nullable: true })
    providerEmail!: string | null;

    @CreateDateColumn({ type: 'timestamptz' })
    createdAt!: Date;
}
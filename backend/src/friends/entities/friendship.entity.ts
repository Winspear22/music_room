/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   friendship.entity.ts                               :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: adnen <adnen@student.42.fr>                +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/03 03:55:19 by adnen             #+#    #+#             */
/*   Updated: 2026/12/03 05:20:44 by adnen            ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import {
  Check,
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { User } from '../../users/entities/user.entity.js';

export enum FriendshipStatus
{
    PENDING = 'PENDING',
    ACCEPTED = 'ACCEPTED',
    REJECTED = 'REJECTED',
    BLOCKED = 'BLOCKED'
}

@Entity('friendships')
// Verrou SQL PostgreSQL : impossible de s'ajouter soi-même en ami (même si le code avait un bug).
// Si violée, Postgres renvoie le code 23514 -> DatabaseExceptionFilter renvoie 400 Bad Request.
@Check('"requesterId" <> "addresseeId"')
export class Friendship
{
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    // Utilisateur qui fait la demande d'ami
    @Column({type: 'uuid'})
    requesterId!: string;

    // Utilisateur qui reçoit la demande d'ami
    @Column({ type: 'uuid' })
    addresseeId!: string;

    // Si un compte est supprimé, ses lignes d'amitié sont nettoyées automatiquement
    @ManyToOne(() => User, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'requesterId' })
    requester!: User;

    @ManyToOne(() => User, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'addresseeId' })
    addressee!: User;

    @Column({
        type: 'enum',
        enum: FriendshipStatus,
        default: FriendshipStatus.PENDING,
    })
    status!: FriendshipStatus;

    @CreateDateColumn({ type: 'timestamptz' })
    createdAt!: Date;

    @UpdateDateColumn({ type: 'timestamptz' })
    updatedAt!: Date;
}
/* ************************************************************************** */
/*                                                                            */
/*                                                        :::      ::::::::   */
/*   user-block.entity.ts                               :+:      :+:    :+:   */
/*                                                    +:+ +:+         +:+     */
/*   By: adnen <adnen@student.42.fr>                +#+  +:+       +#+        */
/*                                                +#+#+#+#+#+   +#+           */
/*   Created: 2026/12/08 05:18:00 by adnen             #+#    #+#             */
/*   Updated: 2026/12/08 05:18:00 by adnen            ###   ########.fr       */
/*                                                                            */
/* ************************************************************************** */

import {
    Check,
    Column,
    CreateDateColumn,
    Entity,
    Index,
    JoinColumn,
    ManyToOne,
    PrimaryGeneratedColumn,
    Unique,
} from 'typeorm';
import { User } from '../../users/entities/user.entity.js';

// Table dirigée et indépendante : Alice et Bob peuvent chacun bloquer / débloquer
// l'autre de leur côté sans jamais pouvoir écraser ou supprimer le blocage adverse.
@Entity('user_blocks')
@Check('"blockerId" <> "blockedId"')
@Unique(['blockerId', 'blockedId'])
@Index('IDX_user_blocks_blocked', ['blockedId'])
export class UserBlock
{
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    @Column({ type: 'uuid' })
    blockerId!: string;

    @Column({ type: 'uuid' })
    blockedId!: string;

    @ManyToOne(() => User, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'blockerId' })
    blocker!: User;

    @ManyToOne(() => User, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'blockedId' })
    blocked!: User;

    @CreateDateColumn({ type: 'timestamptz' })
    createdAt!: Date;
}

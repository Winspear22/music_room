import { Check, Column, CreateDateColumn, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn, Unique } from 'typeorm';
import { User } from '../../users/entities/user.entity.js';

// owner autorise delegate à piloter sa lecture (et à y brancher ses propres appareils)
@Entity('delegations')
@Unique('UQ_delegations_pair', ['ownerId', 'delegateId'])
@Check('"ownerId" <> "delegateId"')
export class Delegation
{
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    @Column({ type: 'uuid' })
    ownerId!: string;

    @Column({ type: 'uuid' })
    delegateId!: string;

    @ManyToOne(() => User, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'ownerId' })
    owner!: User;

    @ManyToOne(() => User, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'delegateId' })
    delegate!: User;

    @CreateDateColumn({ type: 'timestamptz' })
    createdAt!: Date;
}

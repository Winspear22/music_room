import { Column, CreateDateColumn, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { User } from '../../users/entities/user.entity.js';

@Entity('devices')
export class Device
{
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    @Index()
    @Column({ type: 'uuid' })
    ownerId!: string;

    @ManyToOne(() => User, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'ownerId' })
    owner!: User;

    @Column({ type: 'varchar', length: 80 })
    name!: string;

    @Column({ type: 'varchar', length: 20 })
    platform!: string;

    @CreateDateColumn({ type: 'timestamptz' })
    createdAt!: Date;
}

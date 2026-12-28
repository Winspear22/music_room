import {
    Column,
    CreateDateColumn,
    Entity,
    Index,
    JoinColumn,
    ManyToOne,
    PrimaryGeneratedColumn,
    UpdateDateColumn,
} from 'typeorm';
import { User } from '../../users/entities/user.entity.js';

export enum PlaylistVisibility
{
    PUBLIC = 'PUBLIC',
    PRIVATE = 'PRIVATE',
}

@Entity('playlists')
export class Playlist
{
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    @Index()
    @Column({ type: 'uuid' })
    ownerId!: string;

    @ManyToOne(() => User, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'ownerId' })
    owner!: User;

    @Column({ type: 'varchar', length: 100 })
    name!: string;

    @Column({ type: 'varchar', length: 500, nullable: true })
    description!: string | null;

    @Column({ type: 'enum', enum: PlaylistVisibility, default: PlaylistVisibility.PRIVATE })
    visibility!: PlaylistVisibility;

    // Incrémenté à chaque modification des pistes : sert aux clients à détecter qu'ils sont périmés.
    @Column({ type: 'int', default: 1 })
    version!: number;

    @CreateDateColumn({ type: 'timestamptz' })
    createdAt!: Date;

    @UpdateDateColumn({ type: 'timestamptz' })
    updatedAt!: Date;
}

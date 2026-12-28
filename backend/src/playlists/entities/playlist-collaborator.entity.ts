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
import { Playlist } from './playlist.entity.js';

// EDITOR : voit et modifie. VIEWER : invité en lecture seule (voit même si la playlist est privée).
export enum CollaboratorRole
{
    EDITOR = 'EDITOR',
    VIEWER = 'VIEWER',
}

@Entity('playlist_collaborators')
@Unique('UQ_playlist_collaborators_pair', ['playlistId', 'userId'])
export class PlaylistCollaborator
{
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    @Column({ type: 'uuid' })
    playlistId!: string;

    @Column({ type: 'uuid' })
    userId!: string;

    @ManyToOne(() => Playlist, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'playlistId' })
    playlist!: Playlist;

    @ManyToOne(() => User, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'userId' })
    user!: User;

    @Column({ type: 'enum', enum: CollaboratorRole, default: CollaboratorRole.EDITOR })
    role!: CollaboratorRole;

    @CreateDateColumn({ type: 'timestamptz' })
    createdAt!: Date;
}

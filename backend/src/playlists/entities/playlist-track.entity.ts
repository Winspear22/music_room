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
import { Playlist } from './playlist.entity.js';

@Entity('playlist_tracks')
@Index('IDX_playlist_tracks_order', ['playlistId', 'position'])
export class PlaylistTrack
{
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    @Column({ type: 'uuid' })
    playlistId!: string;

    @ManyToOne(() => Playlist, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'playlistId' })
    playlist!: Playlist;

    // Position 0-based, contiguë (0..n-1), maintenue sous verrou de ligne sur la playlist.
    @Column({ type: 'int' })
    position!: number;

    // Fournisseur musical (deezer, youtube...) + identifiant chez ce fournisseur.
    @Column({ type: 'varchar', length: 30 })
    provider!: string;

    @Column({ type: 'varchar', length: 100 })
    externalId!: string;

    @Column({ type: 'varchar', length: 200 })
    title!: string;

    @Column({ type: 'varchar', length: 200, nullable: true })
    artist!: string | null;

    @Column({ type: 'int', nullable: true })
    durationSec!: number | null;

    @Column({ type: 'uuid' })
    addedById!: string;

    @ManyToOne(() => User, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'addedById' })
    addedBy!: User;

    @CreateDateColumn({ type: 'timestamptz' })
    createdAt!: Date;
}

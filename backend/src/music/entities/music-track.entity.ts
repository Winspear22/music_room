import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn, Unique, UpdateDateColumn } from 'typeorm';

// Catalogue interne : copie minimale des métadonnées nécessaires à l'affichage d'une playlist.
// Les playlists référencent cette table (id interne), jamais le format brut du fournisseur.
// Volontairement NON stockés : URL d'extrait (signée et expirante), fichiers audio, images (seule l'URL est gardée).
@Entity('music_tracks')
@Unique('UQ_music_tracks_provider_external', ['provider', 'externalId'])
export class MusicTrackEntity
{
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    @Column({ type: 'varchar', length: 20 })
    provider!: string;

    @Column({ type: 'varchar', length: 32 })
    externalId!: string;

    @Column({ type: 'varchar', length: 300 })
    title!: string;

    @Column({ type: 'varchar', length: 300 })
    artistName!: string;

    @Column({ type: 'varchar', length: 32 })
    artistExternalId!: string;

    @Column({ type: 'varchar', length: 300, nullable: true })
    albumTitle!: string | null;

    @Column({ type: 'varchar', length: 32, nullable: true })
    albumExternalId!: string | null;

    @Column({ type: 'varchar', length: 2048, nullable: true })
    coverUrl!: string | null;

    @Column({ type: 'integer' })
    durationSeconds!: number;

    @Column({ type: 'varchar', length: 2048, nullable: true })
    externalUrl!: string | null;

    @Column({ type: 'boolean', nullable: true })
    explicit!: boolean | null;

    @Column({ type: 'timestamptz' })
    lastSyncedAt!: Date;

    @CreateDateColumn({ type: 'timestamptz' })
    createdAt!: Date;

    @UpdateDateColumn({ type: 'timestamptz' })
    updatedAt!: Date;
}

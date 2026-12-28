import { Column, Entity, PrimaryColumn, UpdateDateColumn } from 'typeorm';

export enum PlayerStatus
{
    PLAYING = 'PLAYING',
    PAUSED = 'PAUSED',
}

// Une session de lecture par utilisateur (clé = ownerId). Les appareils lisent cet état, les délégués le modifient.
@Entity('player_sessions')
export class PlayerSession
{
    @PrimaryColumn({ type: 'uuid' })
    ownerId!: string;

    @Column({ type: 'uuid', nullable: true })
    playlistId!: string | null;

    @Column({ type: 'int', default: 0 })
    trackIndex!: number;

    @Column({ type: 'enum', enum: PlayerStatus, default: PlayerStatus.PAUSED })
    status!: PlayerStatus;

    @Column({ type: 'int', default: 0 })
    positionMs!: number;

    // Appareil qui doit réellement jouer le son (le sien, ou celui d'un délégué)
    @Column({ type: 'uuid', nullable: true })
    activeDeviceId!: string | null;

    // Incrémenté à chaque commande : permet aux appareils de détecter un changement
    @Column({ type: 'int', default: 1 })
    revision!: number;

    @Column({ type: 'uuid', nullable: true })
    updatedById!: string | null;

    @UpdateDateColumn({ type: 'timestamptz' })
    updatedAt!: Date;
}

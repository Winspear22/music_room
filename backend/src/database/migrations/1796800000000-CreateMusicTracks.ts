import { type MigrationInterface, type QueryRunner } from 'typeorm';

export class CreateMusicTracks1796800000000 implements MigrationInterface
{
    name = 'CreateMusicTracks1796800000000';

    public async up(queryRunner: QueryRunner): Promise<void>
    {
        await queryRunner.query(
            `CREATE TABLE "music_tracks" (
                "id" uuid NOT NULL DEFAULT gen_random_uuid(),
                "provider" character varying(20) NOT NULL,
                "externalId" character varying(32) NOT NULL,
                "title" character varying(300) NOT NULL,
                "artistName" character varying(300) NOT NULL,
                "artistExternalId" character varying(32) NOT NULL,
                "albumTitle" character varying(300),
                "albumExternalId" character varying(32),
                "coverUrl" character varying(2048),
                "durationSeconds" integer NOT NULL,
                "externalUrl" character varying(2048),
                "explicit" boolean,
                "lastSyncedAt" TIMESTAMP WITH TIME ZONE NOT NULL,
                "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                CONSTRAINT "UQ_music_tracks_provider_external" UNIQUE ("provider", "externalId"),
                CONSTRAINT "CHK_music_tracks_duration" CHECK ("durationSeconds" >= 0),
                CONSTRAINT "PK_music_tracks_id" PRIMARY KEY ("id")
            )`,
        );
    }

    public async down(queryRunner: QueryRunner): Promise<void>
    {
        await queryRunner.query(`DROP TABLE "music_tracks"`);
    }
}

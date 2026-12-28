import { type MigrationInterface, type QueryRunner } from 'typeorm';

export class CreateDelegation1797100000000 implements MigrationInterface
{
    name = 'CreateDelegation1797100000000';

    public async up(q: QueryRunner): Promise<void>
    {
        await q.query(`CREATE TYPE "player_sessions_status_enum" AS ENUM ('PLAYING','PAUSED')`);
        await q.query(
            `CREATE TABLE "devices" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "ownerId" uuid NOT NULL, "name" character varying(80) NOT NULL, "platform" character varying(20) NOT NULL, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_devices_id" PRIMARY KEY ("id"), CONSTRAINT "FK_devices_owner" FOREIGN KEY ("ownerId") REFERENCES "users"("id") ON DELETE CASCADE)`,
        );
        await q.query(`CREATE INDEX "IDX_devices_owner" ON "devices" ("ownerId")`);
        await q.query(
            `CREATE TABLE "delegations" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "ownerId" uuid NOT NULL, "delegateId" uuid NOT NULL, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_delegations_id" PRIMARY KEY ("id"), CONSTRAINT "UQ_delegations_pair" UNIQUE ("ownerId","delegateId"), CONSTRAINT "CHK_delegations_no_self" CHECK ("ownerId" <> "delegateId"), CONSTRAINT "FK_delegations_owner" FOREIGN KEY ("ownerId") REFERENCES "users"("id") ON DELETE CASCADE, CONSTRAINT "FK_delegations_delegate" FOREIGN KEY ("delegateId") REFERENCES "users"("id") ON DELETE CASCADE)`,
        );
        await q.query(`CREATE INDEX "IDX_delegations_delegate" ON "delegations" ("delegateId")`);
        await q.query(
            `CREATE TABLE "player_sessions" ("ownerId" uuid NOT NULL, "playlistId" uuid, "trackIndex" integer NOT NULL DEFAULT 0, "status" "player_sessions_status_enum" NOT NULL DEFAULT 'PAUSED', "positionMs" integer NOT NULL DEFAULT 0, "activeDeviceId" uuid, "revision" integer NOT NULL DEFAULT 1, "updatedById" uuid, "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_player_sessions" PRIMARY KEY ("ownerId"), CONSTRAINT "FK_player_sessions_owner" FOREIGN KEY ("ownerId") REFERENCES "users"("id") ON DELETE CASCADE, CONSTRAINT "FK_player_sessions_playlist" FOREIGN KEY ("playlistId") REFERENCES "playlists"("id") ON DELETE SET NULL, CONSTRAINT "FK_player_sessions_device" FOREIGN KEY ("activeDeviceId") REFERENCES "devices"("id") ON DELETE SET NULL)`,
        );
    }

    public async down(q: QueryRunner): Promise<void>
    {
        await q.query(`DROP TABLE "player_sessions"`);
        await q.query(`DROP TABLE "delegations"`);
        await q.query(`DROP TABLE "devices"`);
        await q.query(`DROP TYPE "player_sessions_status_enum"`);
    }
}

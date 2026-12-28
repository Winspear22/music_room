import { type MigrationInterface, type QueryRunner } from 'typeorm';

export class CreatePlaylists1797000000000 implements MigrationInterface
{
    name = 'CreatePlaylists1797000000000';

    public async up(q: QueryRunner): Promise<void>
    {
        await q.query(`CREATE TYPE "playlists_visibility_enum" AS ENUM ('PUBLIC','PRIVATE')`);
        await q.query(`CREATE TYPE "playlist_collaborators_role_enum" AS ENUM ('EDITOR','VIEWER')`);
        await q.query(
            `CREATE TABLE "playlists" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "ownerId" uuid NOT NULL, "name" character varying(100) NOT NULL, "description" character varying(500), "visibility" "playlists_visibility_enum" NOT NULL DEFAULT 'PRIVATE', "version" integer NOT NULL DEFAULT 1, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_playlists_id" PRIMARY KEY ("id"), CONSTRAINT "FK_playlists_owner" FOREIGN KEY ("ownerId") REFERENCES "users"("id") ON DELETE CASCADE)`,
        );
        await q.query(`CREATE INDEX "IDX_playlists_owner" ON "playlists" ("ownerId")`);
        await q.query(
            `CREATE TABLE "playlist_collaborators" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "playlistId" uuid NOT NULL, "userId" uuid NOT NULL, "role" "playlist_collaborators_role_enum" NOT NULL DEFAULT 'EDITOR', "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_playlist_collaborators_id" PRIMARY KEY ("id"), CONSTRAINT "UQ_playlist_collaborators_pair" UNIQUE ("playlistId","userId"), CONSTRAINT "FK_playlist_collaborators_playlist" FOREIGN KEY ("playlistId") REFERENCES "playlists"("id") ON DELETE CASCADE, CONSTRAINT "FK_playlist_collaborators_user" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE)`,
        );
        await q.query(`CREATE INDEX "IDX_playlist_collaborators_user" ON "playlist_collaborators" ("userId")`);
        await q.query(
            `CREATE TABLE "playlist_tracks" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "playlistId" uuid NOT NULL, "position" integer NOT NULL, "provider" character varying(30) NOT NULL, "externalId" character varying(100) NOT NULL, "title" character varying(200) NOT NULL, "artist" character varying(200), "durationSec" integer, "addedById" uuid NOT NULL, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_playlist_tracks_id" PRIMARY KEY ("id"), CONSTRAINT "FK_playlist_tracks_playlist" FOREIGN KEY ("playlistId") REFERENCES "playlists"("id") ON DELETE CASCADE, CONSTRAINT "FK_playlist_tracks_added_by" FOREIGN KEY ("addedById") REFERENCES "users"("id") ON DELETE CASCADE)`,
        );
        await q.query(`CREATE INDEX "IDX_playlist_tracks_order" ON "playlist_tracks" ("playlistId","position")`);
    }

    public async down(q: QueryRunner): Promise<void>
    {
        await q.query(`DROP TABLE "playlist_tracks"`);
        await q.query(`DROP TABLE "playlist_collaborators"`);
        await q.query(`DROP TABLE "playlists"`);
        await q.query(`DROP TYPE "playlist_collaborators_role_enum"`);
        await q.query(`DROP TYPE "playlists_visibility_enum"`);
    }
}

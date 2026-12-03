import { MigrationInterface, QueryRunner } from "typeorm";

export class CreateUsers1796263072513 implements MigrationInterface {
    name = 'CreateUsers1796263072513'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "users" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "email" character varying(255) NOT NULL, "username" character varying(50) NOT NULL, "passwordHash" text, "isEmailVerified" boolean NOT NULL DEFAULT false, "displayName" character varying(120), "avatarUrl" text, "bio" character varying(500), "friendsInfo" jsonb NOT NULL DEFAULT '{}', "privateInfo" jsonb NOT NULL DEFAULT '{}', "musicPreferences" jsonb NOT NULL DEFAULT '{}', "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "UQ_97672ac88f789774dd47f7c8be3" UNIQUE ("email"), CONSTRAINT "UQ_fe0bb3f6520ee0469504521e710" UNIQUE ("username"), CONSTRAINT "PK_a3ffb1c0c8416b9fc6f907b7433" PRIMARY KEY ("id"))`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP TABLE "users"`);
    }

}

import { type MigrationInterface, type QueryRunner } from 'typeorm';

export class CreateUserBlocksAndFriendIndexes1796703000000 implements MigrationInterface
{
    name = 'CreateUserBlocksAndFriendIndexes1796703000000';

    public async up(queryRunner: QueryRunner): Promise<void>
    {
        await queryRunner.query(
            `CREATE TABLE "user_blocks" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "blockerId" uuid NOT NULL, "blockedId" uuid NOT NULL, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "CHK_user_blocks_no_self" CHECK ("blockerId" <> "blockedId"), CONSTRAINT "UQ_user_blocks_pair" UNIQUE ("blockerId", "blockedId"), CONSTRAINT "PK_user_blocks_id" PRIMARY KEY ("id"))`,
        );
        await queryRunner.query(
            `ALTER TABLE "user_blocks" ADD CONSTRAINT "FK_user_blocks_blocker" FOREIGN KEY ("blockerId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
        );
        await queryRunner.query(
            `ALTER TABLE "user_blocks" ADD CONSTRAINT "FK_user_blocks_blocked" FOREIGN KEY ("blockedId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
        );
        await queryRunner.query(
            `CREATE INDEX "IDX_user_blocks_blocked" ON "user_blocks" ("blockedId")`,
        );
        await queryRunner.query(
            `CREATE INDEX "IDX_friendships_requester_status" ON "friendships" ("requesterId", "status")`,
        );
        await queryRunner.query(
            `CREATE INDEX "IDX_friendships_addressee_status" ON "friendships" ("addresseeId", "status")`,
        );
    }

    public async down(queryRunner: QueryRunner): Promise<void>
    {
        await queryRunner.query(`DROP INDEX IF EXISTS "IDX_friendships_addressee_status"`);
        await queryRunner.query(`DROP INDEX IF EXISTS "IDX_friendships_requester_status"`);
        await queryRunner.query(`DROP INDEX IF EXISTS "IDX_user_blocks_blocked"`);
        await queryRunner.query(`ALTER TABLE "user_blocks" DROP CONSTRAINT "FK_user_blocks_blocked"`);
        await queryRunner.query(`ALTER TABLE "user_blocks" DROP CONSTRAINT "FK_user_blocks_blocker"`);
        await queryRunner.query(`DROP TABLE "user_blocks"`);
    }
}

import { type MigrationInterface, type QueryRunner } from 'typeorm';

export class UniqueLowerUsername1796617000000 implements MigrationInterface
{
    name = 'UniqueLowerUsername1796617000000';

    public async up(queryRunner: QueryRunner): Promise<void>
    {
        await queryRunner.query(
            `CREATE UNIQUE INDEX "IDX_users_username_lower" ON "users" (LOWER("username"))`,
        );
    }

    public async down(queryRunner: QueryRunner): Promise<void>
    {
        await queryRunner.query(`DROP INDEX IF EXISTS "IDX_users_username_lower"`);
    }
}

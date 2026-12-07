import { MigrationInterface, QueryRunner } from "typeorm";

export class CreateOAuthAccounts1796615184171 implements MigrationInterface {
    name = 'CreateOAuthAccounts1796615184171'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "oauth_accounts" ("id" uuid NOT NULL DEFAULT gen_random_uuid(), "userId" uuid NOT NULL, "provider" character varying(20) NOT NULL, "providerUserId" character varying(255) NOT NULL, "providerEmail" character varying(255), "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "UQ_f8a608724b07af0beef47800252" UNIQUE ("userId", "provider"), CONSTRAINT "UQ_c19fa42ed0acda7104b0e9bd564" UNIQUE ("provider", "providerUserId"), CONSTRAINT "PK_710a81523f515b78f894e33bb10" PRIMARY KEY ("id"))`);
        await queryRunner.query(`ALTER TABLE "oauth_accounts" ADD CONSTRAINT "FK_4c22f13249ce02f89dc6d226e9c" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "oauth_accounts" DROP CONSTRAINT "FK_4c22f13249ce02f89dc6d226e9c"`);
        await queryRunner.query(`DROP TABLE "oauth_accounts"`);
    }

}

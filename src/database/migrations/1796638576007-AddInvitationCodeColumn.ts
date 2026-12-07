import { MigrationInterface, QueryRunner } from "typeorm";

export class AddInvitationCodeColumn1796638576007 implements MigrationInterface {
    name = 'AddInvitationCodeColumn1796638576007'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "room" ADD "invitationCode" character varying NOT NULL`);
        await queryRunner.query(`ALTER TABLE "room" ADD CONSTRAINT "UQ_2f099b8c01265908de66fc89f88" UNIQUE ("invitationCode")`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "room" DROP CONSTRAINT "UQ_2f099b8c01265908de66fc89f88"`);
        await queryRunner.query(`ALTER TABLE "room" DROP COLUMN "invitationCode"`);
    }

}

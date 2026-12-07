import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddRoomMembersTable1796311945409 implements MigrationInterface {
  name = 'AddRoomMembersTable1796311945409';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "room" DROP CONSTRAINT "FK_0468c843ad48d3455e48d40ddd4"`);
    await queryRunner.query(`ALTER TABLE "room" RENAME COLUMN "userId" TO "ownerId"`);
    await queryRunner.query(
      `CREATE TABLE "room_members" ("memberId" integer NOT NULL, "roomId" integer NOT NULL, "joinAt" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_dc0816d1de7b0f4963425b9b3f5" PRIMARY KEY ("memberId", "roomId"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_a27f901523ddfa2eaecb16a597" ON "room_members"  ("roomId") `,
    );
    await queryRunner.query(`ALTER TABLE "room" ALTER COLUMN "ownerId" SET NOT NULL`);
    await queryRunner.query(
      `ALTER TABLE "room_members" ADD CONSTRAINT "FK_4083fe7f9c6de3e9b38ba8e90f7" FOREIGN KEY ("memberId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "room_members" ADD CONSTRAINT "FK_a27f901523ddfa2eaecb16a5976" FOREIGN KEY ("roomId") REFERENCES "room"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "room" ADD CONSTRAINT "FK_65283be59094a73fed31ffeee4e" FOREIGN KEY ("ownerId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "room" DROP CONSTRAINT "FK_65283be59094a73fed31ffeee4e"`);
    await queryRunner.query(
      `ALTER TABLE "room_members" DROP CONSTRAINT "FK_a27f901523ddfa2eaecb16a5976"`,
    );
    await queryRunner.query(
      `ALTER TABLE "room_members" DROP CONSTRAINT "FK_4083fe7f9c6de3e9b38ba8e90f7"`,
    );
    await queryRunner.query(`ALTER TABLE "room" ALTER COLUMN "ownerId" DROP NOT NULL`);
    await queryRunner.query(`DROP INDEX "public"."IDX_a27f901523ddfa2eaecb16a597"`);
    await queryRunner.query(`DROP TABLE "room_members"`);
    await queryRunner.query(`ALTER TABLE "room" RENAME COLUMN "ownerId" TO "userId"`);
    await queryRunner.query(
      `ALTER TABLE "room" ADD CONSTRAINT "FK_0468c843ad48d3455e48d40ddd4" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
  }
}

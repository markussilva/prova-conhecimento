import type { MigrationInterface, QueryRunner } from 'typeorm';
export class HumanMessages1795000001000 implements MigrationInterface {
  async up(q: QueryRunner): Promise<void> {
    await q.query(
      "ALTER TABLE messages DROP CONSTRAINT messages_role_check; ALTER TABLE messages ADD CONSTRAINT messages_role_check CHECK(role IN ('user','assistant','analyst')); ALTER TABLE messages ADD COLUMN sender_id uuid;",
    );
  }
  async down(q: QueryRunner): Promise<void> {
    const rows = await q.query(
      "SELECT 1 FROM messages WHERE role='analyst' LIMIT 1",
    );
    if (rows.length)
      throw new Error(
        'Cannot revert while analyst messages exist; preserve history',
      );
    await q.query(
      "ALTER TABLE messages DROP COLUMN sender_id; ALTER TABLE messages DROP CONSTRAINT messages_role_check; ALTER TABLE messages ADD CONSTRAINT messages_role_check CHECK(role IN ('user','assistant'));",
    );
  }
}

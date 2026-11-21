import type { MigrationInterface, QueryRunner } from 'typeorm';
export class ConversationWorkflow1795000000000 implements MigrationInterface {
  async up(q: QueryRunner): Promise<void> {
    await q.query(
      "ALTER TABLE conversations ADD COLUMN context jsonb NOT NULL DEFAULT '{}'; ALTER TABLE messages ADD COLUMN command jsonb, ADD COLUMN response jsonb NOT NULL DEFAULT '[]';",
    );
  }
  async down(q: QueryRunner): Promise<void> {
    await q.query(
      'ALTER TABLE messages DROP COLUMN response, DROP COLUMN command; ALTER TABLE conversations DROP COLUMN context;',
    );
  }
}

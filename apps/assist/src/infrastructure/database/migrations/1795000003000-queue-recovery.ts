import type { MigrationInterface, QueryRunner } from 'typeorm';
export class QueueRecovery1795000003000 implements MigrationInterface {
  async up(q: QueryRunner): Promise<void> {
    await q.query(`ALTER TABLE outbox ADD COLUMN checked_at timestamptz, ADD COLUMN replay_token uuid;
 CREATE INDEX outbox_reconcile ON outbox(checked_at) WHERE canceled_at IS NULL;
 CREATE TABLE queue_retry_requests(request_id uuid PRIMARY KEY,message_id uuid NOT NULL REFERENCES messages(id),actor_id uuid NOT NULL,created_at timestamptz NOT NULL DEFAULT now());`);
  }
  async down(q: QueryRunner): Promise<void> {
    await q.query(
      'DROP TABLE queue_retry_requests; DROP INDEX outbox_reconcile; ALTER TABLE outbox DROP COLUMN replay_token,DROP COLUMN checked_at;',
    );
  }
}

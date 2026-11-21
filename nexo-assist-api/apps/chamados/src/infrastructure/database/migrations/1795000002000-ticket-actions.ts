import type { MigrationInterface, QueryRunner } from 'typeorm';
export class TicketActions1795000002000 implements MigrationInterface {
  async up(q: QueryRunner): Promise<void> {
    await q.query(`CREATE TABLE ticket_actions (
 id uuid PRIMARY KEY,ticket_id uuid NOT NULL REFERENCES tickets(id),owner_id uuid NOT NULL,actor_id uuid NOT NULL,
 conversation_id uuid NOT NULL,request_id uuid NOT NULL,payload jsonb NOT NULL,result jsonb NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(),UNIQUE(owner_id,request_id));
 CREATE INDEX ticket_actions_ticket ON ticket_actions(ticket_id,created_at);`);
  }
  async down(q: QueryRunner): Promise<void> {
    await q.query('DROP TABLE ticket_actions;');
  }
}

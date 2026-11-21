import type { MigrationInterface, QueryRunner } from 'typeorm';
export class InitialSchema1761600000000 implements MigrationInterface {
  async up(q: QueryRunner): Promise<void> {
    await q.query(`CREATE TABLE tickets (
      id uuid PRIMARY KEY, owner_id uuid NOT NULL, draft jsonb NOT NULL,
      priority text NOT NULL CHECK (priority IN ('critical','high','medium','low')),
      status text NOT NULL DEFAULT 'open' CHECK (status IN ('open','resolved','waiting')),
      version integer NOT NULL DEFAULT 1, created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now(), deadline timestamptz NOT NULL, resolved_at timestamptz
    ); CREATE INDEX tickets_owner ON tickets(owner_id, updated_at DESC);
    CREATE UNIQUE INDEX tickets_open_problem ON tickets(owner_id, (draft->>'problemKey')) WHERE status <> 'resolved';
    CREATE TABLE drafts (
      id uuid PRIMARY KEY, owner_id uuid NOT NULL, payload jsonb NOT NULL, priority text NOT NULL,
      target_id uuid REFERENCES tickets(id), target_version integer, operation text NOT NULL,
      expires_at timestamptz NOT NULL DEFAULT now() + interval '30 minutes',
      confirmed_ticket_id uuid REFERENCES tickets(id), created_at timestamptz NOT NULL DEFAULT now()
    );
    CREATE TABLE articles (id text PRIMARY KEY, title text NOT NULL, content text NOT NULL, tags text[] NOT NULL);
    `);
  }
  async down(q: QueryRunner): Promise<void> {
    await q.query(
      'DROP TABLE articles; DROP TABLE drafts; DROP TABLE tickets;',
    );
  }
}

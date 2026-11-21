import type { MigrationInterface, QueryRunner } from 'typeorm';
export class InitialSchema1761600000000 implements MigrationInterface {
  async up(q: QueryRunner): Promise<void> {
    await q.query(`CREATE TABLE conversations (
      id uuid PRIMARY KEY, owner_id uuid NOT NULL, state text NOT NULL DEFAULT 'agent'
      CHECK (state IN ('agent','waiting','human','closed')),
      analyst_id uuid, message_count integer NOT NULL DEFAULT 0 CHECK(message_count BETWEEN 0 AND 30),
      version integer NOT NULL DEFAULT 1, summary text, created_at timestamptz NOT NULL DEFAULT now()
    ); CREATE INDEX conversations_owner ON conversations(owner_id,created_at DESC);
    CREATE TABLE messages (
      id uuid PRIMARY KEY, conversation_id uuid NOT NULL REFERENCES conversations(id),
      role text NOT NULL CHECK(role IN ('user','assistant')), content text NOT NULL,
      request_id uuid, reply_to uuid UNIQUE REFERENCES messages(id), trace jsonb,
      created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(conversation_id,request_id)
    );
    CREATE INDEX messages_conversation ON messages(conversation_id,created_at);
    CREATE TABLE outbox (
      id uuid PRIMARY KEY REFERENCES messages(id), conversation_id uuid NOT NULL REFERENCES conversations(id),
      published_at timestamptz, canceled_at timestamptz, created_at timestamptz NOT NULL DEFAULT now()
    ); CREATE INDEX outbox_pending ON outbox(created_at) WHERE published_at IS NULL;`);
  }
  async down(q: QueryRunner): Promise<void> {
    await q.query(
      'DROP TABLE outbox; DROP TABLE messages; DROP TABLE conversations;',
    );
  }
}

import {
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DataSource } from 'typeorm';
import {
  OperacoesRepository,
  type OutboxStats,
} from '../../domain/operacoes.repository.js';
@Injectable()
export class PostgresOperacoesRepository extends OperacoesRepository {
  constructor(@Inject(DataSource) private readonly db: DataSource) {
    super();
  }
  async stats(): Promise<OutboxStats> {
    const rows: OutboxStats[] = await this.db.query(`SELECT
   (count(*) FILTER(WHERE o.published_at IS NULL AND o.canceled_at IS NULL AND r.id IS NULL))::int AS pending,
   (count(*) FILTER(WHERE o.published_at IS NOT NULL AND o.canceled_at IS NULL AND r.id IS NULL))::int AS awaiting,
   (count(*) FILTER(WHERE o.replay_token IS NOT NULL AND o.canceled_at IS NULL AND r.id IS NULL))::int AS "replayPending",
   (count(*) FILTER(WHERE r.id IS NOT NULL))::int AS completed,
   (count(*) FILTER(WHERE o.canceled_at IS NOT NULL))::int AS canceled
   FROM outbox o LEFT JOIN messages r ON r.reply_to=o.id`);
    return rows[0]!;
  }
  retry(
    messageId: string,
    actorId: string,
    requestId: string,
  ): Promise<{ messageId: string; requestId: string; status: 'requested' }> {
    return this.db.transaction(async (tx) => {
      await tx.query('SELECT pg_advisory_xact_lock(hashtext($1))', [requestId]);
      const previous: { message_id: string; actor_id: string }[] =
        await tx.query(
          'SELECT * FROM queue_retry_requests WHERE request_id=$1',
          [requestId],
        );
      if (previous[0]) {
        if (
          previous[0].message_id !== messageId ||
          previous[0].actor_id !== actorId
        )
          throw new ConflictException('IDEMPOTENCY_CONFLICT');
        return { messageId, requestId, status: 'requested' };
      }
      const rows: { state: string; canceled_at: Date | null }[] =
        await tx.query(
          'SELECT c.state,o.canceled_at FROM outbox o JOIN conversations c ON c.id=o.conversation_id WHERE o.id=$1 FOR UPDATE OF c,o',
          [messageId],
        );
      if (!rows[0]) throw new NotFoundException();
      const replies: { id: string }[] = await tx.query(
        'SELECT id FROM messages WHERE reply_to=$1',
        [messageId],
      );
      if (rows[0].state !== 'agent' || rows[0].canceled_at || replies.length)
        throw new ConflictException('MESSAGE_ALREADY_HANDLED_OR_PAUSED');
      await tx.query(
        'INSERT INTO queue_retry_requests(request_id,message_id,actor_id) VALUES($1,$2,$3)',
        [requestId, messageId, actorId],
      );
      await tx.query(
        'UPDATE outbox SET replay_token=$1,checked_at=NULL WHERE id=$2',
        [requestId, messageId],
      );
      return { messageId, requestId, status: 'requested' };
    });
  }
}

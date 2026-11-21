import { randomUUID } from 'node:crypto';
import {
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DataSource, type EntityManager } from 'typeorm';
import {
  calculateDeadline,
  canReopen,
  classifyPriority,
  type TicketDraft,
  type Pagination,
  type Principal,
  type TicketAction,
  type TicketActionResult,
} from '@nexo/shared';
import { ChamadoRepository } from '../../domain/repositories/chamado.repository.js';
import type {
  StoredDraft,
  Ticket,
} from '../../domain/entities/chamado.entity.js';
@Injectable()
export class PostgresChamadoRepository extends ChamadoRepository {
  constructor(@Inject(DataSource) private readonly db: DataSource) {
    super();
  }
  async history(ownerId: string, ticketId: string): Promise<unknown[]> {
    const own: Ticket[] = await this.db.query(
      'SELECT * FROM tickets WHERE id=$1 AND owner_id=$2',
      [ticketId, ownerId],
    );
    if (!own[0]) throw new NotFoundException();
    return this.db.query(
      "SELECT id,actor_id,conversation_id,payload->>'kind' AS kind,payload->>'note' AS note,created_at FROM ticket_actions WHERE ticket_id=$1 AND owner_id=$2 ORDER BY created_at,id LIMIT 100",
      [ticketId, ownerId],
    );
  }
  operate(
    ownerId: string,
    ticketId: string,
    scope: NonNullable<Principal['attendance']>,
    action: TicketAction,
  ): Promise<TicketActionResult> {
    return this.db.transaction(async (tx) => {
      await tx.query('SELECT pg_advisory_xact_lock(hashtext($1))', [ownerId]);
      const previous: {
        ticket_id: string;
        actor_id: string;
        conversation_id: string;
        payload: TicketAction;
        result: TicketActionResult;
      }[] = await tx.query(
        'SELECT * FROM ticket_actions WHERE owner_id=$1 AND request_id=$2',
        [ownerId, action.requestId],
      );
      const prior = previous[0];
      if (prior) {
        const identical =
          prior.ticket_id === ticketId &&
          prior.actor_id === scope.analystId &&
          prior.conversation_id === scope.conversationId &&
          prior.payload.kind === action.kind &&
          prior.payload.note === action.note &&
          prior.payload.expectedVersion === action.expectedVersion;
        if (!identical) throw new ConflictException('IDEMPOTENCY_CONFLICT');
        return prior.result;
      }
      const rows: Ticket[] = await tx.query(
        'SELECT * FROM tickets WHERE id=$1 AND owner_id=$2 FOR UPDATE',
        [ticketId, ownerId],
      );
      const ticket = rows[0];
      if (!ticket) throw new NotFoundException();
      if (ticket.version !== action.expectedVersion)
        throw new ConflictException('TICKET_STALE');
      if (ticket.status === 'resolved')
        throw new ConflictException('TICKET_RESOLVED');
      const status =
        action.kind === 'resolve'
          ? 'resolved'
          : action.kind === 'transfer'
            ? 'waiting'
            : ticket.status;
      const deadline = calculateDeadline(new Date(), ticket.priority);
      const result: TicketActionResult = {
        actionId: randomUUID(),
        ticketId,
        status,
        version: ticket.version + 1,
        deadline: deadline.toISOString(),
      };
      await tx.query(
        "UPDATE tickets SET status=$1,deadline=$2,updated_at=now(),version=version+1,resolved_at=CASE WHEN $1='resolved' THEN now() ELSE NULL END WHERE id=$3 AND owner_id=$4",
        [status, deadline, ticketId, ownerId],
      );
      await tx.query(
        'INSERT INTO ticket_actions(id,ticket_id,owner_id,actor_id,conversation_id,request_id,payload,result) VALUES($1,$2,$3,$4,$5,$6,$7,$8)',
        [
          result.actionId,
          ticketId,
          ownerId,
          scope.analystId,
          scope.conversationId,
          action.requestId,
          action,
          result,
        ],
      );
      return result;
    });
  }
  async list(
    ownerId: string,
    page: Pagination = { limit: 50 },
  ): Promise<Ticket[]> {
    if (page.before) {
      const own: Ticket[] = await this.db.query(
        'SELECT * FROM tickets WHERE owner_id=$1 AND id=$2',
        [ownerId, page.before],
      );
      if (!own[0]) throw new NotFoundException('CURSOR_NOT_FOUND');
    }
    return this.db.query(
      `SELECT * FROM tickets WHERE owner_id=$1 ${page.before ? 'AND (created_at,id)<(SELECT created_at,id FROM tickets WHERE id=$3 AND owner_id=$1)' : ''} ORDER BY created_at DESC,id DESC LIMIT $2`,
      page.before ? [ownerId, page.limit, page.before] : [ownerId, page.limit],
    );
  }

  private async target(
    tx: EntityManager,
    ownerId: string,
    key: string,
  ): Promise<Ticket | undefined> {
    const rows: Ticket[] = await tx.query(
      `SELECT * FROM tickets WHERE owner_id=$1 AND draft->>'problemKey'=$2
      ORDER BY (status <> 'resolved') DESC, updated_at DESC LIMIT 1 FOR UPDATE`,
      [ownerId, key],
    );
    const ticket = rows[0];
    return ticket &&
      (ticket.status !== 'resolved' ||
        (ticket.resolved_at && canReopen(ticket.resolved_at, new Date())))
      ? ticket
      : undefined;
  }
  prepare(ownerId: string, payload: TicketDraft): Promise<StoredDraft> {
    return this.db.transaction(async (tx) => {
      await tx.query('SELECT pg_advisory_xact_lock(hashtext($1))', [ownerId]);
      const target = await this.target(tx, ownerId, payload.problemKey);
      const operation = target
        ? target.status === 'resolved'
          ? 'reopen'
          : 'update'
        : 'create';
      const rows: StoredDraft[] = await tx.query(
        `INSERT INTO drafts(id,owner_id,payload,priority,target_id,target_version,operation)
        VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
        [
          randomUUID(),
          ownerId,
          payload,
          classifyPriority(payload.impact),
          target?.id ?? null,
          target?.version ?? null,
          operation,
        ],
      );
      return rows[0]!;
    });
  }
  confirm(ownerId: string, draftId: string): Promise<Ticket> {
    return this.db.transaction(async (tx) => {
      await tx.query('SELECT pg_advisory_xact_lock(hashtext($1))', [ownerId]);
      const drafts: StoredDraft[] = await tx.query(
        'SELECT * FROM drafts WHERE id=$1 AND owner_id=$2 FOR UPDATE',
        [draftId, ownerId],
      );
      const draft = drafts[0];
      if (!draft) throw new NotFoundException();
      if (draft.confirmed_ticket_id) {
        const rows: Ticket[] = await tx.query(
          'SELECT * FROM tickets WHERE id=$1 AND owner_id=$2',
          [draft.confirmed_ticket_id, ownerId],
        );
        return rows[0]!;
      }
      if (draft.expires_at.getTime() < Date.now())
        throw new ConflictException('DRAFT_EXPIRED');
      const target = await this.target(tx, ownerId, draft.payload.problemKey);
      if (
        (target?.id ?? null) !== draft.target_id ||
        (target?.version ?? null) !== draft.target_version
      )
        throw new ConflictException('DRAFT_STALE');
      const id = target?.id ?? randomUUID();
      const priority = classifyPriority(draft.payload.impact);
      const deadline = calculateDeadline(new Date(), priority);
      const rows: Ticket[] = target
        ? await tx.query(
            `WITH updated AS (UPDATE tickets SET draft=$1,priority=$2,deadline=$3,status='open',resolved_at=NULL,updated_at=now(),version=version+1 WHERE id=$4 AND owner_id=$5 RETURNING *) SELECT * FROM updated`,
            [draft.payload, priority, deadline, id, ownerId],
          )
        : await tx.query(
            `INSERT INTO tickets(id,owner_id,draft,priority,deadline) VALUES($1,$2,$3,$4,$5) RETURNING *`,
            [id, ownerId, draft.payload, priority, deadline],
          );
      await tx.query('UPDATE drafts SET confirmed_ticket_id=$1 WHERE id=$2', [
        id,
        draftId,
      ]);
      return rows[0]!;
    });
  }
}

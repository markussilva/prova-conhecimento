import { randomUUID } from 'node:crypto';
import {
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DataSource, type EntityManager } from 'typeorm';
import {
  assertCanSend,
  nextState,
  type Principal,
  type Pagination,
  type DecisionTrace,
  type ConversationCommand,
} from '@nexo/shared';
import { ConversaRepository } from '../../domain/repositories/conversa.repository.js';
import type {
  Conversation,
  ConversationSnapshot,
  Message,
  Completion,
  ConversationFilters,
} from '../../domain/entities/conversa.entity.js';
@Injectable()
export class PostgresConversaRepository extends ConversaRepository {
  constructor(@Inject(DataSource) private readonly db: DataSource) {
    super();
  }
  async withAttendance<T>(
    id: string,
    principal: Principal,
    execute: (ownerId: string) => Promise<T>,
  ): Promise<T> {
    if (principal.role !== 'analyst') throw new ForbiddenException();
    return this.db.transaction(async (tx) => {
      const rows: Conversation[] = await tx.query(
        'SELECT * FROM conversations WHERE id=$1 FOR UPDATE',
        [id],
      );
      const c = rows[0];
      if (!c) throw new NotFoundException();
      if (c.state !== 'human' || c.analyst_id !== principal.sub)
        throw new ForbiddenException();
      return execute(c.owner_id);
    });
  }
  async create(ownerId: string): Promise<Conversation> {
    const rows: Conversation[] = await this.db.query(
      'INSERT INTO conversations(id,owner_id) VALUES($1,$2) RETURNING *',
      [randomUUID(), ownerId],
    );
    return rows[0]!;
  }
  async list(
    principal: Principal,
    filters: ConversationFilters = {},
  ): Promise<Conversation[]> {
    const conditions: string[] = [];
    const params: (string | number)[] = [];
    if (principal.role !== 'analyst') {
      params.push(principal.sub);
      conditions.push(`owner_id=$${params.length}`);
    }
    if (filters.state) {
      params.push(filters.state);
      conditions.push(`state=$${params.length}`);
    }
    if (filters.analystId) {
      params.push(filters.analystId);
      conditions.push(`analyst_id=$${params.length}`);
    }
    if (filters.before) {
      const scope = principal.role === 'analyst' ? '' : 'AND owner_id=$2';
      const cursor: { id: string }[] = await this.db.query(
        `SELECT id FROM conversations WHERE id=$1 ${scope}`,
        principal.role === 'analyst'
          ? [filters.before]
          : [filters.before, principal.sub],
      );
      if (!cursor[0]) throw new NotFoundException('CURSOR_NOT_FOUND');
      params.push(filters.before);
      conditions.push(
        `(created_at,id)<(SELECT created_at,id FROM conversations WHERE id=$${params.length})`,
      );
    }
    params.push(filters.limit ?? 50);
    return this.db.query(
      `SELECT * FROM conversations ${conditions.length ? 'WHERE ' + conditions.join(' AND ') : ''} ORDER BY created_at DESC,id DESC LIMIT $${params.length}`,
      params,
    );
  }
  sendHuman(
    id: string,
    principal: Principal,
    requestId: string,
    content: string,
  ): Promise<Message> {
    return this.db.transaction(async (tx) => {
      const rows: Conversation[] = await tx.query(
        'SELECT * FROM conversations WHERE id=$1 FOR UPDATE',
        [id],
      );
      const c = rows[0];
      if (!c || (principal.role === 'employee' && c.owner_id !== principal.sub))
        throw new NotFoundException();
      if (
        principal.role === 'analyst' &&
        (c.state !== 'human' || c.analyst_id !== principal.sub)
      )
        throw new ForbiddenException();
      const existing: Message[] = await tx.query(
        'SELECT * FROM messages WHERE conversation_id=$1 AND request_id=$2',
        [id, requestId],
      );
      if (existing[0]) {
        if (
          existing[0].sender_id !== principal.sub ||
          existing[0].content !== content
        )
          throw new ConflictException('IDEMPOTENCY_CONFLICT');
        return existing[0];
      }
      if (c.state !== 'waiting' && c.state !== 'human')
        throw new ConflictException('HUMAN_ATTENDANCE_REQUIRED');
      if (principal.role === 'employee') {
        if (c.message_count >= 30) throw new ConflictException('MESSAGE_LIMIT');
        await tx.query(
          'UPDATE conversations SET message_count=message_count+1 WHERE id=$1',
          [id],
        );
      }
      const messages: Message[] = await tx.query(
        'INSERT INTO messages(id,conversation_id,role,content,request_id,sender_id) VALUES($1,$2,$3,$4,$5,$6) RETURNING *',
        [
          randomUUID(),
          id,
          principal.role === 'analyst' ? 'analyst' : 'user',
          content,
          requestId,
          principal.sub,
        ],
      );
      return messages[0]!;
    });
  }

  async read(
    id: string,
    principal: Principal,
    page: Pagination = { limit: 100 },
  ): Promise<ConversationSnapshot> {
    const rows: Conversation[] = await this.db.query(
      `SELECT * FROM conversations WHERE id=$1 ${principal.role === 'analyst' ? '' : 'AND owner_id=$2'}`,
      principal.role === 'analyst' ? [id] : [id, principal.sub],
    );
    if (!rows[0]) throw new NotFoundException();
    if (page.before) {
      const cursor: { id: string }[] = await this.db.query(
        'SELECT id FROM messages WHERE id=$1 AND conversation_id=$2',
        [page.before, id],
      );
      if (!cursor[0]) throw new NotFoundException('MESSAGE_CURSOR_NOT_FOUND');
    }
    const params: (string | number)[] = [id, page.limit + 1];
    let condition = '';
    if (page.before) {
      params.push(page.before);
      condition =
        'AND (created_at,id)<(SELECT created_at,id FROM messages WHERE id=$3 AND conversation_id=$1)';
    }
    const batch: Message[] = await this.db.query(
      `SELECT * FROM messages WHERE conversation_id=$1 ${condition} ORDER BY created_at DESC,id DESC LIMIT $2`,
      params,
    );
    const visible = batch.slice(0, page.limit);
    return {
      conversation: rows[0],
      messages: visible.slice().reverse(),
      messagesPage: {
        limit: page.limit,
        nextBefore: batch.length > page.limit ? visible.at(-1)!.id : null,
      },
    };
  }
  send(
    id: string,
    ownerId: string,
    requestId: string,
    content: string,
    command?: ConversationCommand,
  ): Promise<Message> {
    return this.db.transaction(async (tx) => {
      const rows: Conversation[] = await tx.query(
        'SELECT * FROM conversations WHERE id=$1 AND owner_id=$2 FOR UPDATE',
        [id, ownerId],
      );
      const conversation = rows[0];
      if (!conversation) throw new NotFoundException();
      const existing: Message[] = await tx.query(
        'SELECT * FROM messages WHERE conversation_id=$1 AND request_id=$2',
        [id, requestId],
      );
      if (existing[0]) {
        if (
          existing[0].content !== content ||
          JSON.stringify(existing[0].command ?? null) !==
            JSON.stringify(command ?? null)
        )
          throw new ConflictException('IDEMPOTENCY_CONFLICT');
        return existing[0];
      }
      try {
        assertCanSend(conversation.state, conversation.message_count);
      } catch (error) {
        throw new ConflictException((error as Error).message);
      }
      if (
        command &&
        command.type !== 'select_ticket' &&
        conversation.context?.pendingDraft?.id !== command.draftId
      )
        throw new ConflictException('DRAFT_NOT_ACTIVE');
      const pending: { id: string }[] = await tx.query(
        `SELECT m.id FROM messages m WHERE m.conversation_id=$1 AND m.role='user' AND EXISTS (SELECT 1 FROM outbox o WHERE o.id=m.id AND o.canceled_at IS NULL) AND NOT EXISTS (SELECT 1 FROM messages r WHERE r.reply_to=m.id) LIMIT 1`,
        [id],
      );
      if (pending.length) throw new ConflictException('MESSAGE_PROCESSING');
      const messageId = randomUUID();
      const messages: Message[] = await tx.query(
        `INSERT INTO messages(id,conversation_id,role,content,request_id,command) VALUES($1,$2,'user',$3,$4,$5) RETURNING *`,
        [messageId, id, content, requestId, command ?? null],
      );
      await tx.query(
        'UPDATE conversations SET message_count=message_count+1 WHERE id=$1',
        [id],
      );
      await tx.query('INSERT INTO outbox(id,conversation_id) VALUES($1,$2)', [
        messageId,
        id,
      ]);
      return messages[0]!;
    });
  }
  transition(
    id: string,
    principal: Principal,
    action: 'handoff' | 'claim' | 'release' | 'close',
    summary?: string,
  ): Promise<Conversation> {
    return this.db.transaction(async (tx) => {
      const rows: Conversation[] = await tx.query(
        'SELECT * FROM conversations WHERE id=$1 FOR UPDATE',
        [id],
      );
      const c = rows[0];
      if (!c || (principal.role !== 'analyst' && c.owner_id !== principal.sub))
        throw new NotFoundException();
      if (action !== 'handoff' && principal.role !== 'analyst')
        throw new ForbiddenException();
      if (c.state === 'human' && c.analyst_id !== principal.sub)
        throw new ForbiddenException('Assigned to another analyst');
      let state;
      try {
        state = nextState(c.state, action);
      } catch {
        throw new ConflictException('INVALID_TRANSITION');
      }
      if (action === 'handoff') {
        await tx.query(
          'UPDATE outbox SET canceled_at=now() WHERE conversation_id=$1',
          [id],
        );
        if (!summary) {
          const history: { content: string }[] = await tx.query(
            'SELECT content FROM messages WHERE conversation_id=$1 ORDER BY created_at DESC LIMIT 6',
            [id],
          );
          summary =
            history
              .map((m) => m.content)
              .reverse()
              .join('\n')
              .slice(-2000) || 'Transferência solicitada pelo funcionário.';
        }
      }
      const updated: Conversation[] = await tx.query(
        `WITH updated AS (UPDATE conversations SET state=$1,version=version+1,analyst_id=$2,summary=COALESCE($3,summary) WHERE id=$4 RETURNING *) SELECT * FROM updated`,
        [state, state === 'human' ? principal.sub : null, summary ?? null, id],
      );
      return updated[0]!;
    });
  }
  async processingSnapshot(
    messageId: string,
  ): Promise<ConversationSnapshot | null> {
    const rows: Conversation[] = await this.db.query(
      `SELECT c.* FROM conversations c JOIN messages m ON m.conversation_id=c.id WHERE m.id=$1 AND c.state='agent' AND EXISTS(SELECT 1 FROM outbox o WHERE o.id=m.id AND o.canceled_at IS NULL) AND NOT EXISTS(SELECT 1 FROM messages r WHERE r.reply_to=m.id)`,
      [messageId],
    );
    const c = rows[0];
    if (!c) return null;
    const messages: Message[] = await this.db.query(
      'SELECT * FROM (SELECT * FROM messages WHERE conversation_id=$1 ORDER BY created_at DESC,id DESC LIMIT 100) recent ORDER BY created_at,id',
      [c.id],
    );
    return { conversation: c, messages };
  }
  async complete(
    messageId: string,
    version: number,
    content: string,
    trace: DecisionTrace,
    handoff: boolean,
    options?: Pick<Completion, 'context' | 'response'>,
  ): Promise<void> {
    await this.finish(messageId, version, async () => ({
      content,
      trace,
      handoff,
      ...options,
    }));
  }
  async completeCommand(
    messageId: string,
    version: number,
    execute: () => Promise<Completion>,
  ): Promise<void> {
    // A bounded HTTP command runs under the conversation lock: handoff cannot
    // overtake an already authorized confirmation. Remote confirmation is idempotent.
    await this.finish(messageId, version, execute);
  }
  private async finish(
    messageId: string,
    version: number,
    execute: () => Promise<Completion>,
  ): Promise<void> {
    await this.db.transaction(async (tx) => {
      const rows: Conversation[] = await tx.query(
        'SELECT c.* FROM conversations c JOIN messages m ON m.conversation_id=c.id WHERE m.id=$1 FOR UPDATE OF c',
        [messageId],
      );
      const c = rows[0];
      if (!c || c.state !== 'agent' || c.version !== version) return;
      const replied: { id: string }[] = await tx.query(
        'SELECT id FROM messages WHERE reply_to=$1',
        [messageId],
      );
      if (replied.length) return;
      const result = await execute();
      await tx.query(
        "INSERT INTO messages(id,conversation_id,role,content,reply_to,trace,response) VALUES($1,$2,'assistant',$3,$4,$5,$6)",
        [
          randomUUID(),
          c.id,
          result.content,
          messageId,
          result.trace,
          JSON.stringify(result.response ?? []),
        ],
      );
      if (result.context)
        await tx.query('UPDATE conversations SET context=$1 WHERE id=$2', [
          result.context,
          c.id,
        ]);
      if (result.handoff) await this.saveHandoff(tx, c.id, result.trace);
    });
  }
  private async saveHandoff(
    tx: EntityManager,
    id: string,
    trace: DecisionTrace,
  ): Promise<void> {
    const history: { content: string }[] = await tx.query(
      "SELECT content FROM messages WHERE conversation_id=$1 AND role='user' ORDER BY created_at DESC,id DESC LIMIT 6",
      [id],
    );
    const summary = history
      .reverse()
      .map((m) => m.content)
      .join('\n')
      .slice(-2000);
    await tx.query(
      "UPDATE conversations SET state='waiting',version=version+1,summary=$1 WHERE id=$2",
      [
        `${summary}\nAção: ${trace.action}. Motivo: ${trace.reason}`.slice(
          0,
          2500,
        ),
        id,
      ],
    );
  }
}

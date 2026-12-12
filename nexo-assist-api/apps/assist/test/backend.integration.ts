import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { HttpChamadosGateway } from '../src/modules/agent/infrastructure/clients/http-chamados.gateway.js';
import { ProcessarMensagemUseCase } from '../src/modules/agent/application/usecases/processar-mensagem.usecase.js';
import { ConduzirChamadoUseCase } from '../src/modules/agent/application/usecases/conduzir-chamado.usecase.js';
import type { Interpretation } from '@nexo/agent';
import { createServer } from 'node:http';
import { getQueueToken } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { Interpreter } from '@nexo/agent';
import { OutboxPublisher } from '../src/infrastructure/queues/outbox.publisher.js';
import { AGENT_QUEUE } from '../src/infrastructure/queues/constants.js';
import { setTimeout as delay } from 'node:timers/promises';
import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it, jest } from '@jest/globals';
import { NestFactory } from '@nestjs/core';
import type { INestApplication, INestApplicationContext } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { DataSource } from 'typeorm';
import { demoAnalyst } from '@nexo/auth';
import { AppModule as AssistModule } from '../src/app.module.js';
import { PostgresConversaRepository } from '../src/modules/conversa/infrastructure/repositories/postgres-conversa.repository.js';
import { WorkerModule } from '../src/worker.module.js';
import { AppModule as ChamadosModule } from '../../chamados/src/app.module.js';
import { createDataSource as assistDb } from '../src/infrastructure/database/data-source.js';
import { createDataSource as chamadosDb } from '../../chamados/src/infrastructure/database/data-source.js';
process.env.NODE_ENV = 'test';
process.env.ASSIST_DATABASE_URL =
  process.env.TEST_ASSIST_DATABASE_URL ??
  'postgresql://nexo_test:nexo_test@127.0.0.1:55432/assist_test';
process.env.CHAMADOS_DATABASE_URL =
  process.env.TEST_CHAMADOS_DATABASE_URL ??
  'postgresql://nexo_test:nexo_test@127.0.0.1:55432/chamados_test';
for (const key of ['ASSIST_DATABASE_URL', 'CHAMADOS_DATABASE_URL']) {
  if (!new URL(process.env[key]!).pathname.endsWith('_test'))
    throw new Error('Integration requires isolated *_test databases');
}
process.env.REDIS_HOST = '127.0.0.1';
process.env.REDIS_PORT = '56379';
process.env.JWT_SECRET = 'integration-only-secret-with-more-than-32-characters';
process.env.CHAMADOS_API_URL = 'http://127.0.0.1:3001';
process.env.LLM_MODE = 'disabled';
process.env.LLM_MODEL = '';
process.env.LEGACY_SIMULATION = 'off';
process.env.LEGACY_DELAY_MS = '0';
process.env.AGENT_CONFIDENCE_THRESHOLD = '0.8';
const draft = {
  title: 'Falha na VPN',
  description: 'A VPN não conecta neste notebook.',
  type: 'INC',
  category: 'Rede e VPN',
  affected: 'Ana',
  problemKey: `vpn-${randomUUID()}`,
  impact: {
    affectedScope: 'person',
    stopped: true,
    commitmentToday: false,
    workaround: false,
  },
};
let assist: INestApplication;
let chamados: INestApplication;
let worker: INestApplicationContext | undefined;
let dbA: DataSource;
let dbC: DataSource;
let baseA: string;
let baseC: string;
let ana: string;
let bruno: string;
let analyst: string;
async function request(
  base: string,
  path: string,
  token?: string,
  body?: unknown,
) {
  const response = await fetch(`${base}/api/v1/${path}`, {
    method: body === undefined ? 'GET' : 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  return { status: response.status, data: await response.json() };
}
beforeAll(async () => {
  dbA = await assistDb().initialize();
  dbC = await chamadosDb().initialize();
  await dbA.runMigrations();
  await dbC.runMigrations();
  // Only dedicated *_test databases and fixed test Redis (56379) are used.
  await dbA.query('TRUNCATE outbox, messages, conversations CASCADE');
  await dbC.query('TRUNCATE drafts, tickets, articles CASCADE');
  const testQueue = new Queue(AGENT_QUEUE, {
    connection: { host: '127.0.0.1', port: 56379 },
  });
  try {
    await testQueue.obliterate({ force: true });
  } finally {
    await testQueue.close();
  }

  assist = await NestFactory.create(AssistModule, { logger: false });
  assist.setGlobalPrefix('api/v1');
  await assist.listen(0, '127.0.0.1');
  baseA = await assist.getUrl();
  chamados = await NestFactory.create(ChamadosModule, { logger: false });
  chamados.setGlobalPrefix('api/v1');
  await chamados.listen(0, '127.0.0.1');
  baseC = await chamados.getUrl();
  process.env.CHAMADOS_API_URL = baseC;
  ana = (
    await request(baseA, 'auth/login', undefined, {
      email: 'ana@nexo.example',
      password: 'anything',
    })
  ).data.accessToken;
  bruno = (
    await request(baseA, 'auth/login', undefined, {
      email: 'bruno@nexo.example',
      password: 'anything',
    })
  ).data.accessToken;
  analyst = await assist.get(JwtService).signAsync(demoAnalyst);
}, 20000);
afterAll(async () => {
  await worker?.close();
  await assist?.close();
  await chamados?.close();
  if (dbA?.isInitialized) await dbA.destroy();
  if (dbC?.isInitialized) await dbC.destroy();
});
describe('PostgreSQL, APIs autenticadas e BullMQ reais', () => {
  it('consulta somente o perfil autenticado, sem aceitar troca por query', async () => {
    expect((await request(baseA, 'auth/me')).status).toBe(401);
    const result = await request(baseA, 'auth/login', undefined, {
      email: 'markus@nexo.example',
      password: 'demo',
    });
    expect(result.status).toBe(201);
    const own = await request(
      baseA,
      'auth/me?id=00000000-0000-4000-8000-000000000001',
      result.data.accessToken,
    );
    expect(own.status).toBe(200);
    expect(own.data).toEqual({
      id: '00000000-0000-4000-8000-000000000004',
      name: 'Markus Silva',
      email: 'markus@nexo.example',
      role: 'employee',
    });
    expect((await request(baseA, 'auth/me', ana)).data.email).toBe(
      'ana@nexo.example',
    );
  });
  it('nega não autenticado e campos incompletos', async () => {
    expect((await request(baseC, 'tickets')).status).toBe(401);
    expect((await request(baseC, 'tickets/drafts', ana, {})).status).toBe(400);
  });
  it('não altera ticket antes da confirmação, isola donos e confirma uma vez', async () => {
    const preview = await request(baseC, 'tickets/drafts', ana, draft);
    expect(preview.status).toBe(201);
    expect(
      (await request(baseC, 'tickets', ana)).data.some(
        (t: { draft: { problemKey: string } }) =>
          t.draft.problemKey === draft.problemKey,
      ),
    ).toBe(false);
    expect(
      (
        await request(
          baseC,
          `tickets/drafts/${preview.data.id}/confirm`,
          bruno,
          {},
        )
      ).status,
    ).toBe(404);
    const [a, b] = await Promise.all([
      request(baseC, `tickets/drafts/${preview.data.id}/confirm`, ana, {}),
      request(baseC, `tickets/drafts/${preview.data.id}/confirm`, ana, {}),
    ]);
    expect([201, 202]).toContain(a.status);
    expect([201, 202]).toContain(b.status);
    expect(a.data.id).toEqual(expect.any(String));
    expect(a.data.id).toBe(b.data.id);
    expect(a.data.priority).toBe('high');
    expect(
      (await request(baseC, 'tickets', bruno)).data.some(
        (t: { id: string }) => t.id === a.data.id,
      ),
    ).toBe(false);
  });
  it('draft concorrente obsoleto recebe 409 em vez de duplicar', async () => {
    const payload = { ...draft, problemKey: `race-${randomUUID()}` };
    const a = await request(baseC, 'tickets/drafts', ana, payload);
    const b = await request(baseC, 'tickets/drafts', ana, payload);
    expect(
      (await request(baseC, `tickets/drafts/${a.data.id}/confirm`, ana, {}))
        .status,
    ).toBe(201);
    expect(
      (await request(baseC, `tickets/drafts/${b.data.id}/confirm`, ana, {}))
        .status,
    ).toBe(409);
    const update = await request(baseC, 'tickets/drafts', ana, {
      ...payload,
      description: 'Informação adicional confirmada pelo funcionário.',
    });
    expect(update.data.operation).toBe('update');
    const updated = await request(
      baseC,
      `tickets/drafts/${update.data.id}/confirm`,
      ana,
      {},
    );
    expect(updated.data.version).toBe(2);
  });
  it('reabre resolvido há quatro dias e não reabre após sete dias', async () => {
    for (const days of [4, 8]) {
      const payload = { ...draft, problemKey: `reopen-${randomUUID()}` };
      const preview = await request(baseC, 'tickets/drafts', ana, payload);
      const original = await request(
        baseC,
        `tickets/drafts/${preview.data.id}/confirm`,
        ana,
        {},
      );
      await dbC.query(
        "UPDATE tickets SET status='resolved',resolved_at=now()-$1*interval '1 day' WHERE id=$2",
        [days, original.data.id],
      );
      const reopen = await request(baseC, 'tickets/drafts', ana, payload);
      expect(reopen.data.operation).toBe(days === 4 ? 'reopen' : 'create');
      const result = await request(
        baseC,
        `tickets/drafts/${reopen.data.id}/confirm`,
        ana,
        {},
      );
      if (days === 4) expect(result.data.id).toBe(original.data.id);
      else expect(result.data.id).not.toBe(original.data.id);
    }
  });
  it('não expõe histórico de outro funcionário e valida idempotência da mensagem', async () => {
    worker = await NestFactory.createApplicationContext(WorkerModule, {
      logger: false,
    });
    const conversation = await request(baseA, 'conversations', ana, {});
    const id = conversation.data.id;
    expect((await request(baseA, `conversations/${id}`, bruno)).status).toBe(
      404,
    );
    const body = {
      requestId: randomUUID(),
      content: 'Quero falar com uma pessoa',
    };
    const [a, b] = await Promise.all([
      request(baseA, `conversations/${id}/messages`, ana, body),
      request(baseA, `conversations/${id}/messages`, ana, body),
    ]);
    expect([201, 202]).toContain(a.status);
    expect([201, 202]).toContain(b.status);
    expect(a.data.id).toEqual(expect.any(String));
    expect(a.data.id).toBe(b.data.id);
    expect(
      (
        await request(baseA, `conversations/${id}/messages`, ana, {
          ...body,
          content: 'Conteúdo diferente',
        })
      ).status,
    ).toBe(409);
    await waitFor(
      async () => {
        const snapshot = (await request(baseA, `conversations/${id}`, ana))
          .data;
        expect(snapshot.conversation.state).toBe('waiting');
        expect(
          snapshot.messages.filter(
            (m: { role: string }) => m.role === 'assistant',
          ),
        ).toHaveLength(1);
      },
      { timeout: 10000, interval: 200 },
    );
    expect(
      (
        await request(baseA, `conversations/${id}/messages`, ana, {
          requestId: randomUUID(),
          content: 'Nova mensagem',
        })
      ).status,
    ).toBe(409);
    expect(
      (
        await request(baseA, `conversations/${id}/transitions`, ana, {
          action: 'claim',
        })
      ).status,
    ).toBe(403);
    expect(
      (
        await request(baseA, `conversations/${id}/transitions`, analyst, {
          action: 'claim',
        })
      ).data.state,
    ).toBe('human');
    expect(
      (
        await request(baseA, `conversations/${id}/transitions`, analyst, {
          action: 'release',
        })
      ).data.state,
    ).toBe('agent');
    await worker.close();
    worker = undefined;
  });
  it('entrega duplicada não troca estado depois de uma resposta já persistida', async () => {
    const conversation = await request(baseA, 'conversations', ana, {});
    const message = await request(
      baseA,
      `conversations/${conversation.data.id}/messages`,
      ana,
      { requestId: randomUUID(), content: 'Mensagem controlada' },
    );
    const repository = new PostgresConversaRepository(dbA);
    const trace = {
      intent: 'clarify',
      action: 'clarify',
      confidence: 1,
      reason: 'Cenário de integração',
      ruleIds: [],
      sourceIds: [],
      promptVersion: 'test',
      model: 'none',
    };
    await repository.complete(
      message.data.id,
      1,
      'Pergunta de esclarecimento',
      trace,
      false,
    );
    await repository.complete(
      message.data.id,
      1,
      'Resposta duplicada',
      trace,
      true,
    );
    const snapshot = (
      await request(baseA, `conversations/${conversation.data.id}`, ana)
    ).data;
    expect(snapshot.conversation.state).toBe('agent');
    expect(
      snapshot.messages.filter((m: { role: string }) => m.role === 'assistant'),
    ).toHaveLength(1);
  });
  it('rejeita draft expirado sem criar chamado', async () => {
    const preview = await request(baseC, 'tickets/drafts', ana, {
      ...draft,
      problemKey: `expired-${randomUUID()}`,
    });
    expect(preview.status).toBe(201);
    await dbC.query(
      "UPDATE drafts SET expires_at=now()-interval '1 second' WHERE id=$1",
      [preview.data.id],
    );
    const result = await request(
      baseC,
      `tickets/drafts/${preview.data.id}/confirm`,
      ana,
      {},
    );
    expect(result.status).toBe(409);
    expect(result.data.message).toBe('DRAFT_EXPIRED');
    const rows = await dbC.query(
      'SELECT confirmed_ticket_id FROM drafts WHERE id=$1',
      [preview.data.id],
    );
    expect(rows[0].confirmed_ticket_id).toBeNull();
  });
  it('aplica limite persistido de 30 mensagens e preserva atomicidade da outbox', async () => {
    const conversation = await request(baseA, 'conversations', ana, {});
    const id = conversation.data.id;
    const repository = new PostgresConversaRepository(dbA);
    const trace = {
      intent: 'clarify',
      action: 'clarify',
      confidence: 1,
      reason: 'Teste',
      ruleIds: [],
      sourceIds: [],
      promptVersion: 'test',
      model: 'none',
    };
    for (let i = 0; i < 30; i++) {
      const accepted = await request(
        baseA,
        `conversations/${id}/messages`,
        ana,
        { requestId: randomUUID(), content: `Mensagem ${i + 1}` },
      );
      expect(accepted.status).toBe(202);
      await repository.complete(
        accepted.data.id,
        1,
        'Esclarecimento',
        trace,
        false,
      );
    }
    const blocked = await request(baseA, `conversations/${id}/messages`, ana, {
      requestId: randomUUID(),
      content: 'Mensagem 31',
    });
    expect(blocked.status).toBe(409);
    expect(blocked.data.message).toBe('MESSAGE_LIMIT');
    const rows = await dbA.query(
      'SELECT count(*)::int AS total FROM outbox WHERE conversation_id=$1',
      [id],
    );
    expect(rows[0].total).toBe(30);
    expect(
      (await request(baseA, `conversations/${id}`, ana)).data.conversation
        .message_count,
    ).toBe(30);
  });
  it('dois analistas disputam o claim e somente o atribuído devolve', async () => {
    const conversation = await request(baseA, 'conversations', ana, {});
    const id = conversation.data.id;
    await request(baseA, `conversations/${id}/transitions`, ana, {
      action: 'handoff',
    });
    const second = await assist.get(JwtService).signAsync({
      ...demoAnalyst,
      sub: randomUUID(),
      email: 'second@nexo.example',
    });
    const results = await Promise.all(
      [analyst, second].map((token) =>
        request(baseA, `conversations/${id}/transitions`, token, {
          action: 'claim',
        }),
      ),
    );
    expect(results.map((r) => r.status).sort()).toEqual([201, 403]);
    const winner = results[0]!.status === 201 ? analyst : second;
    const loser = results[0]!.status === 201 ? second : analyst;
    expect(
      (
        await request(baseA, `conversations/${id}/transitions`, loser, {
          action: 'release',
        })
      ).status,
    ).toBe(403);
    expect(
      (
        await request(baseA, `conversations/${id}/transitions`, winner, {
          action: 'release',
        })
      ).data.state,
    ).toBe('agent');
  });
  it('descarta conclusão tardia e não reativa job cancelado após handoff e devolução', async () => {
    const conversation = await request(baseA, 'conversations', ana, {});
    const id = conversation.data.id;
    const message = await request(baseA, `conversations/${id}/messages`, ana, {
      requestId: randomUUID(),
      content: 'VPN falhou antes do handoff',
    });
    const repository = new PostgresConversaRepository(dbA);
    const before = await repository.processingSnapshot(message.data.id);
    expect(before).not.toBeNull();
    await request(baseA, `conversations/${id}/transitions`, ana, {
      action: 'handoff',
    });
    const trace = {
      intent: 'clarify',
      action: 'reply',
      confidence: 1,
      reason: 'Teste',
      ruleIds: [],
      sourceIds: [],
      promptVersion: 'test',
      model: 'none',
    };
    await repository.complete(
      message.data.id,
      before!.conversation.version,
      'Resposta atrasada',
      trace,
      false,
    );
    expect(
      (await request(baseA, `conversations/${id}`, ana)).data.messages,
    ).toHaveLength(1);
    await request(baseA, `conversations/${id}/transitions`, analyst, {
      action: 'claim',
    });
    await request(baseA, `conversations/${id}/transitions`, analyst, {
      action: 'release',
    });
    expect(await repository.processingSnapshot(message.data.id)).toBeNull();
    expect(
      (
        await request(baseA, `conversations/${id}/messages`, ana, {
          requestId: randomUUID(),
          content: 'Nova mensagem após devolução',
        })
      ).status,
    ).toBe(202);
    // Cancela a nova obrigação para manter isolamento dos próximos workers.
    await request(baseA, `conversations/${id}/transitions`, ana, {
      action: 'handoff',
    });
  });
  it('conversa e histórico persistem após reiniciar a API Assist', async () => {
    const conversation = await request(baseA, 'conversations', ana, {});
    const id = conversation.data.id;
    await request(baseA, `conversations/${id}/messages`, ana, {
      requestId: randomUUID(),
      content: 'Contexto persistente do teste',
    });
    await request(baseA, `conversations/${id}/transitions`, ana, {
      action: 'handoff',
    });
    await assist.close();
    assist = await NestFactory.create(AssistModule, { logger: false });
    assist.setGlobalPrefix('api/v1');
    await assist.listen(0, '127.0.0.1');
    baseA = await assist.getUrl();
    const result = await request(baseA, `conversations/${id}`, ana);
    expect(result.status).toBe(200);
    expect(result.data.conversation.state).toBe('waiting');
    expect(result.data.messages[0].content).toBe(
      'Contexto persistente do teste',
    );
  });
  it('503 real do legado esgota três tentativas BullMQ e encaminha sem sucesso fictício', async () => {
    let calls = 0;
    const server = createServer((_req, res) => {
      calls++;
      res.writeHead(503, { 'Content-Type': 'application/json' });
      res.end('{"message":"Unavailable"}');
    });
    await new Promise<void>((resolve) =>
      server.listen(0, '127.0.0.1', resolve),
    );
    const address = server.address();
    if (!address || typeof address === 'string')
      throw new Error('Invalid test server');
    const originalUrl = process.env.CHAMADOS_API_URL;
    process.env.CHAMADOS_API_URL = `http://127.0.0.1:${address.port}`;
    try {
      worker = await NestFactory.createApplicationContext(WorkerModule, {
        logger: false,
      });
      const publisher = worker.get(OutboxPublisher);
      publisher.onModuleDestroy();
      jest.spyOn(worker.get(Interpreter), 'interpret').mockResolvedValue({
        intent: 'list_tickets',
        confidence: 1,
        reason: 'Interpretação controlada',
        query: '',
      });
      const conversation = await request(baseA, 'conversations', ana, {});
      const message = await request(
        baseA,
        `conversations/${conversation.data.id}/messages`,
        ana,
        { requestId: randomUUID(), content: 'Consultar chamados' },
      );
      const queue = worker.get<Queue>(getQueueToken(AGENT_QUEUE));
      await waitFor(
        async () => {
          await publisher.publish();
          expect(await queue.getJob(message.data.id)).toBeDefined();
        },
        { timeout: 3000, interval: 50 },
      );
      await waitFor(
        async () => {
          const snapshot = (
            await request(baseA, `conversations/${conversation.data.id}`, ana)
          ).data;
          expect(snapshot.conversation.state).toBe('waiting');
          expect(snapshot.messages[1].trace.intent).toBe('unavailable');
        },
        { timeout: 10000, interval: 100 },
      );
      const job = await queue.getJob(message.data.id);
      expect(await job!.getState()).toBe('failed');
      expect(job!.attemptsMade).toBe(3);
      expect(calls).toBe(3);
    } finally {
      await worker?.close();
      worker = undefined;
      process.env.CHAMADOS_API_URL = originalUrl;
      await new Promise<void>((resolve, reject) =>
        server.close((error) => (error ? reject(error) : resolve())),
      );
    }
  });
  it('conversa coleta campos, confirma snapshot e atualiza sem perder a descrição original', async () => {
    const id = (await request(baseA, 'conversations', ana, {})).data.id;
    const interpreter = { interpret: jest.fn<Interpreter['interpret']>() };
    const repository = new PostgresConversaRepository(dbA);
    const gateway = new HttpChamadosGateway(assist.get(JwtService));
    const processor = new ProcessarMensagemUseCase(
      repository,
      interpreter,
      gateway,
      new ConduzirChamadoUseCase(gateway),
    );
    async function turn(content: string, decision: Interpretation) {
      const sent = await request(baseA, `conversations/${id}/messages`, ana, {
        requestId: randomUUID(),
        content,
      });
      expect(sent.status).toBe(202);
      interpreter.interpret.mockResolvedValue(decision);
      await processor.execute(sent.data.id);
      return (await request(baseA, `conversations/${id}`, ana)).data;
    }
    const title = `Notebook sem energia ${randomUUID().slice(0, 6)}`;
    let snapshot = await turn('Meu notebook não liga', {
      intent: 'create_ticket',
      confidence: 1,
      reason: 'Coleta controlada',
      query: '',
      ticket: {
        title,
        description: 'O notebook não liga desde o início da manhã.',
      },
    });
    expect(snapshot.messages.at(-1).response[0].type).toBe('question');
    expect(snapshot.conversation.context.fields.title).toBe(title);
    snapshot = await turn(
      'Afeta somente a mim, impede meu trabalho e não há alternativa',
      {
        intent: 'clarify',
        confidence: 1,
        reason: 'Completa fatos confirmados',
        query: '',
        ticket: {
          type: 'INC',
          category: 'Hardware',
          affected: 'Ana',
          impact: {
            affectedScope: 'person',
            stopped: true,
            commitmentToday: false,
            workaround: false,
          },
        },
      },
    );
    const preview = snapshot.conversation.context.pendingDraft;
    expect(preview.priority).toBe('high');
    expect(snapshot.messages.at(-1).response[0].type).toBe('draft');
    expect(
      (await request(baseC, 'tickets', ana)).data.some(
        (t: { draft: { title: string } }) => t.draft.title === title,
      ),
    ).toBe(false);
    const other = (await request(baseA, 'conversations', ana, {})).data.id;
    expect(
      (
        await request(baseA, `conversations/${other}/commands`, ana, {
          requestId: randomUUID(),
          command: { type: 'confirm_draft', draftId: preview.id },
        })
      ).status,
    ).toBe(409);
    expect(
      (
        await request(baseA, `conversations/${id}/commands`, bruno, {
          requestId: randomUUID(),
          command: { type: 'confirm_draft', draftId: preview.id },
        })
      ).status,
    ).toBe(404);
    const command = {
      requestId: randomUUID(),
      command: { type: 'confirm_draft', draftId: preview.id },
    };
    const sent = await request(
      baseA,
      `conversations/${id}/commands`,
      ana,
      command,
    );
    expect(sent.status).toBe(202);
    expect(
      (await request(baseA, `conversations/${id}/commands`, ana, command)).data
        .id,
    ).toBe(sent.data.id);
    const calls = interpreter.interpret.mock.calls.length;
    await processor.execute(sent.data.id);
    await processor.execute(sent.data.id);
    expect(interpreter.interpret.mock.calls).toHaveLength(calls);
    snapshot = (await request(baseA, `conversations/${id}`, ana)).data;
    const ticket = snapshot.messages.at(-1).response[0].ticket;
    expect(snapshot.conversation.context).toEqual({});
    expect(ticket.title).toBe(title);
    // Updating is another draft; the original description must survive confirmation.
    snapshot = await turn('Quero acrescentar informações', {
      intent: 'update_ticket',
      confidence: 1,
      reason: 'Atualização',
      query: '',
    });
    expect(snapshot.messages.at(-1).response[0].type).toBe('ticket_list');
    const selection = await request(
      baseA,
      `conversations/${id}/commands`,
      ana,
      {
        requestId: randomUUID(),
        command: { type: 'select_ticket', ticketId: ticket.id },
      },
    );
    await processor.execute(selection.data.id);
    snapshot = await turn('Testei outro carregador e também não ligou.', {
      intent: 'update_ticket',
      confidence: 1,
      reason: 'Complemento',
      query: '',
      ticket: { description: 'Testei outro carregador e também não ligou.' },
    });
    const update = snapshot.conversation.context.pendingDraft;
    expect(update.operation).toBe('update');
    expect(update.payload.description).toContain('desde o início da manhã');
    expect(update.payload.description).toContain('outro carregador');
    const confirm = await request(baseA, `conversations/${id}/commands`, ana, {
      requestId: randomUUID(),
      command: { type: 'confirm_draft', draftId: update.id },
    });
    await processor.execute(confirm.data.id);
    const rows = await dbC.query(
      'SELECT version,draft FROM tickets WHERE id=$1',
      [ticket.id],
    );
    expect(rows[0].version).toBe(2);
    expect(rows[0].draft.description).toContain('outro carregador');
  });
  it('cancelamento não cria ticket e confirmação expirada exige novo rascunho', async () => {
    const repository = new PostgresConversaRepository(dbA);
    const gateway = new HttpChamadosGateway(assist.get(JwtService));
    const interpreter = { interpret: jest.fn<Interpreter['interpret']>() };
    const processor = new ProcessarMensagemUseCase(
      repository,
      interpreter,
      gateway,
      new ConduzirChamadoUseCase(gateway),
    );
    for (const expire of [false, true]) {
      const id = (await request(baseA, 'conversations', ana, {})).data.id;
      const title = `Solicitar software ${randomUUID().slice(0, 6)}`;
      interpreter.interpret.mockResolvedValue({
        intent: 'create_ticket',
        confidence: 1,
        reason: 'Teste',
        query: '',
        ticket: {
          title,
          description: 'Solicito uma licença de software para meu trabalho.',
          type: 'REQ',
          category: 'Software',
          affected: 'Ana',
          impact: {
            affectedScope: 'person',
            stopped: false,
            commitmentToday: false,
            workaround: false,
          },
        },
      });
      const sent = await request(baseA, `conversations/${id}/messages`, ana, {
        requestId: randomUUID(),
        content: 'Solicitar licença',
      });
      await processor.execute(sent.data.id);
      const preview = (await request(baseA, `conversations/${id}`, ana)).data
        .conversation.context.pendingDraft;
      if (expire)
        await dbC.query(
          "UPDATE drafts SET expires_at=now()-interval '1 second' WHERE id=$1",
          [preview.id],
        );
      const command = await request(
        baseA,
        `conversations/${id}/commands`,
        ana,
        {
          requestId: randomUUID(),
          command: {
            type: expire ? 'confirm_draft' : 'cancel_draft',
            draftId: preview.id,
          },
        },
      );
      await processor.execute(command.data.id);
      const snapshot = (await request(baseA, `conversations/${id}`, ana)).data;
      expect(snapshot.conversation.context.pendingDraft).toBeUndefined();
      expect(
        (await request(baseC, 'tickets', ana)).data.some(
          (t: { draft: { title: string } }) => t.draft.title === title,
        ),
      ).toBe(false);
      if (expire)
        expect(snapshot.messages.at(-1).trace.action).toBe('draft_conflict');
    }
  });
  it('impacto crítico incompleto transfere sem escrever ou depender do serviço de chamados', async () => {
    const id = (await request(baseA, 'conversations', ana, {})).data.id;
    const repository = new PostgresConversaRepository(dbA);
    const gateway = new HttpChamadosGateway(assist.get(JwtService));
    const interpreter = { interpret: jest.fn<Interpreter['interpret']>() };
    interpreter.interpret.mockResolvedValue({
      intent: 'create_ticket',
      confidence: 1,
      reason: 'Equipe impedida de trabalhar',
      query: '',
      ticket: { impact: { affectedScope: 'team', stopped: true } },
    });
    const processor = new ProcessarMensagemUseCase(
      repository,
      interpreter,
      gateway,
      new ConduzirChamadoUseCase(gateway),
    );
    const sent = await request(baseA, `conversations/${id}/messages`, ana, {
      requestId: randomUUID(),
      content: 'Toda a equipe está parada sem sistema.',
    });
    await processor.execute(sent.data.id);
    const snapshot = (await request(baseA, `conversations/${id}`, ana)).data;
    expect(snapshot.conversation.state).toBe('waiting');
    expect(snapshot.conversation.summary).toContain('Toda a equipe');
    expect(snapshot.conversation.context.pendingDraft).toBeUndefined();
  });
  it('analista atribuído conversa com funcionário sem jobs e consulta apenas o dono atendido', async () => {
    const id = (await request(baseA, 'conversations', ana, {})).data.id;
    expect(
      (
        await request(baseA, `conversations/${id}/human-messages`, ana, {
          requestId: randomUUID(),
          content: 'Fora do atendimento',
        })
      ).status,
    ).toBe(409);
    await request(baseA, `conversations/${id}/transitions`, ana, {
      action: 'handoff',
    });
    const body = {
      requestId: randomUUID(),
      content: 'Preciso acrescentar uma informação ao analista.',
    };
    const first = await request(
      baseA,
      `conversations/${id}/human-messages`,
      ana,
      body,
    );
    expect(first.status).toBe(201);
    expect(
      (await request(baseA, `conversations/${id}/human-messages`, ana, body))
        .data.id,
    ).toBe(first.data.id);
    expect(
      (
        await request(baseA, `conversations/${id}/human-messages`, bruno, {
          requestId: randomUUID(),
          content: 'Intruso',
        })
      ).status,
    ).toBe(404);
    await request(baseA, `conversations/${id}/transitions`, analyst, {
      action: 'claim',
    });
    const second = await assist.get(JwtService).signAsync({
      ...demoAnalyst,
      sub: randomUUID(),
      email: 'other@nexo.example',
    });
    expect(
      (
        await request(baseA, `conversations/${id}/human-messages`, second, {
          requestId: randomUUID(),
          content: 'Outro analista',
        })
      ).status,
    ).toBe(403);
    expect(
      (
        await request(baseA, `conversations/${id}/human-messages`, analyst, {
          requestId: randomUUID(),
          content: 'Estou verificando seu problema.',
        })
      ).data.role,
    ).toBe('analyst');
    const snapshot = (await request(baseA, `conversations/${id}`, ana)).data;
    expect(snapshot.conversation.state).toBe('human');
    expect(snapshot.messages).toHaveLength(2);
    expect(
      (
        await dbA.query(
          'SELECT count(*)::int total FROM outbox WHERE conversation_id=$1',
          [id],
        )
      )[0].total,
    ).toBe(0);
    expect(
      (await request(baseA, `conversations/${id}/tickets`, ana)).status,
    ).toBe(403);
    expect(
      (await request(baseA, `conversations/${id}/tickets`, second)).status,
    ).toBe(403);
    const own = (await request(baseC, 'tickets', ana)).data
      .map((t: { id: string }) => t.id)
      .sort();
    const panel = await request(baseA, `conversations/${id}/tickets`, analyst);
    expect(panel.status).toBe(200);
    expect(panel.data.map((t: { id: string }) => t.id).sort()).toEqual(own);
    const filtered = await request(
      baseA,
      `conversations?state=human&analystId=${demoAnalyst.sub}`,
      analyst,
    );
    expect(filtered.data.some((c: { id: string }) => c.id === id)).toBe(true);
    const employeeList = await request(
      baseA,
      'conversations?state=human',
      bruno,
    );
    expect(employeeList.data.some((c: { id: string }) => c.id === id)).toBe(
      false,
    );
    await request(baseA, `conversations/${id}/transitions`, analyst, {
      action: 'close',
    });
    expect(
      (
        await request(baseA, `conversations/${id}/human-messages`, ana, {
          requestId: randomUUID(),
          content: 'Encerrado',
        })
      ).status,
    ).toBe(409);
    expect(
      (await request(baseA, `conversations/${id}/tickets`, analyst)).status,
    ).toBe(403);
  });
  it('seed mantém categorias e tipos coerentes com os exemplos do service desk', async () => {
    await import('../../chamados/src/infrastructure/database/seed.js');
    const rows: {
      draft: { title: string; type: string; category: string };
      priority: string;
    }[] = await dbC.query(
      "SELECT draft,priority FROM tickets WHERE draft->>'problemKey' IN ('monitor','sap-bloqueado','email')",
    );
    expect(
      rows.find((r) => r.draft.title === 'Monitor adicional'),
    ).toMatchObject({
      draft: { type: 'REQ', category: 'Hardware' },
      priority: 'low',
    });
    expect(
      rows.find((r) => r.draft.title === 'SAP bloqueado')?.draft.category,
    ).toBe('Acesso');
    expect(
      rows.find((r) => r.draft.title === 'E-mail sem sincronizar')?.draft
        .category,
    ).toBe('E-mail');
    expect(
      (await dbC.query('SELECT count(*)::int AS total FROM articles'))[0].total,
    ).toBe(7);
  });
  it('analista transfere, atualiza e resolve ticket com SLA, auditoria e idempotência', async () => {
    const preview = await request(baseC, 'tickets/drafts', ana, {
      ...draft,
      problemKey: `operation-${randomUUID()}`,
    });
    const ticket = (
      await request(baseC, `tickets/drafts/${preview.data.id}/confirm`, ana, {})
    ).data;
    await dbC.query(
      "UPDATE tickets SET deadline=now()-interval '1 day' WHERE id=$1",
      [ticket.id],
    );
    const id = (await request(baseA, 'conversations', ana, {})).data.id;
    await request(baseA, `conversations/${id}/transitions`, ana, {
      action: 'handoff',
    });
    await request(baseA, `conversations/${id}/transitions`, analyst, {
      action: 'claim',
    });
    const action = {
      requestId: randomUUID(),
      expectedVersion: 1,
      kind: 'comment',
      note: 'Primeira resposta do suporte ao funcionário.',
    };
    expect(
      (await request(baseC, `tickets/${ticket.id}/actions`, ana, action))
        .status,
    ).toBe(403);
    expect(
      (
        await request(
          baseA,
          `conversations/${id}/tickets/${ticket.id}/actions`,
          ana,
          action,
        )
      ).status,
    ).toBe(403);
    const second = await assist.get(JwtService).signAsync({
      ...demoAnalyst,
      sub: randomUUID(),
      email: 'other@nexo.example',
    });
    expect(
      (
        await request(
          baseA,
          `conversations/${id}/tickets/${ticket.id}/actions`,
          second,
          action,
        )
      ).status,
    ).toBe(403);
    const [a, b] = await Promise.all([
      request(
        baseA,
        `conversations/${id}/tickets/${ticket.id}/actions`,
        analyst,
        action,
      ),
      request(
        baseA,
        `conversations/${id}/tickets/${ticket.id}/actions`,
        analyst,
        action,
      ),
    ]);
    expect(a.status).toBe(201);
    expect(b.status).toBe(201);
    expect(a.data.actionId).toBe(b.data.actionId);
    expect(a.data.version).toBe(2);
    expect(new Date(a.data.deadline).getTime()).toBeGreaterThan(Date.now());
    expect(
      (
        await request(
          baseA,
          `conversations/${id}/tickets/${ticket.id}/actions`,
          analyst,
          { ...action, requestId: randomUUID() },
        )
      ).status,
    ).toBe(409);
    const foreignPreview = await request(baseC, 'tickets/drafts', bruno, {
      ...draft,
      problemKey: `foreign-${randomUUID()}`,
    });
    const foreign = (
      await request(
        baseC,
        `tickets/drafts/${foreignPreview.data.id}/confirm`,
        bruno,
        {},
      )
    ).data;
    expect(
      (
        await request(
          baseA,
          `conversations/${id}/tickets/${foreign.id}/actions`,
          analyst,
          { ...action, requestId: randomUUID() },
        )
      ).status,
    ).toBe(404);
    const transfer = await request(
      baseA,
      `conversations/${id}/tickets/${ticket.id}/actions`,
      analyst,
      {
        ...action,
        requestId: randomUUID(),
        expectedVersion: 2,
        kind: 'transfer',
        note: 'Encaminhado ao suporte N2.',
      },
    );
    expect(transfer.data.status).toBe('waiting');
    expect(transfer.data.version).toBe(3);
    const resolved = await request(
      baseA,
      `conversations/${id}/tickets/${ticket.id}/actions`,
      analyst,
      {
        ...action,
        requestId: randomUUID(),
        expectedVersion: 3,
        kind: 'resolve',
        note: 'Problema solucionado.',
      },
    );
    expect(resolved.data.status).toBe('resolved');
    expect(resolved.data.version).toBe(4);
    const history = await request(baseC, `tickets/${ticket.id}/actions`, ana);
    expect(history.status).toBe(200);
    expect(history.data).toHaveLength(3);
    expect(history.data[0].note).toBe(action.note);
    expect(
      (await request(baseC, `tickets/${ticket.id}/actions`, bruno)).status,
    ).toBe(404);
    await request(baseA, `conversations/${id}/transitions`, analyst, {
      action: 'release',
    });
    expect(
      (
        await request(
          baseA,
          `conversations/${id}/tickets/${ticket.id}/actions`,
          analyst,
          { ...action, requestId: randomUUID(), expectedVersion: 4 },
        )
      ).status,
    ).toBe(403);
  });
  it('legado simula 503 e atraso de forma opt-in e restaura modo normal', async () => {
    try {
      process.env.LEGACY_SIMULATION = 'unavailable';
      expect((await request(baseC, 'tickets', ana)).status).toBe(503);
      process.env.LEGACY_SIMULATION = 'delay';
      process.env.LEGACY_DELAY_MS = '150';
      await expect(
        fetch(`${baseC}/api/v1/tickets`, {
          headers: { authorization: `Bearer ${ana}` },
          signal: AbortSignal.timeout(25),
        }),
      ).rejects.toThrow();
    } finally {
      process.env.LEGACY_SIMULATION = 'off';
      process.env.LEGACY_DELAY_MS = '0';
    }
    expect((await request(baseC, 'tickets', ana)).status).toBe(200);
  });
  it('paginação preserva escopo e entrega mensagens recentes ao retomar o agent', async () => {
    const id = (await request(baseA, 'conversations', ana, {})).data.id;
    await request(baseA, `conversations/${id}/transitions`, ana, {
      action: 'handoff',
    });
    for (let i = 0; i < 5; i++)
      await request(baseA, `conversations/${id}/human-messages`, ana, {
        requestId: randomUUID(),
        content: `Informação humana ${i}`,
      });
    let page = (await request(baseA, `conversations/${id}?limit=2`, ana)).data;
    const seen = page.messages.map((m: { id: string }) => m.id);
    while (page.messagesPage.nextBefore) {
      page = (
        await request(
          baseA,
          `conversations/${id}?limit=2&before=${page.messagesPage.nextBefore}`,
          ana,
        )
      ).data;
      seen.push(...page.messages.map((m: { id: string }) => m.id));
    }
    expect(seen).toHaveLength(5);
    expect(new Set(seen).size).toBe(5);
    expect(
      (await request(baseA, `conversations/${id}?limit=0`, ana)).status,
    ).toBe(400);
    expect(
      (await request(baseA, `conversations/${id}?before=${randomUUID()}`, ana))
        .status,
    ).toBe(404);
    const first = (await request(baseA, 'conversations?limit=2', ana)).data;
    const second = (
      await request(
        baseA,
        `conversations?limit=2&before=${first.at(-1).id}`,
        ana,
      )
    ).data;
    expect(
      first.some((a: { id: string }) =>
        second.some((b: { id: string }) => b.id === a.id),
      ),
    ).toBe(false);
    const ticketPage = (await request(baseC, 'tickets?limit=2', ana)).data;
    const nextTickets = (
      await request(
        baseC,
        `tickets?limit=2&before=${ticketPage.at(-1).id}`,
        ana,
      )
    ).data;
    expect(
      ticketPage.some((a: { id: string }) =>
        nextTickets.some((b: { id: string }) => b.id === a.id),
      ),
    ).toBe(false);
    await request(baseA, `conversations/${id}/transitions`, analyst, {
      action: 'claim',
    });
    await dbA.query(
      "INSERT INTO messages(id,conversation_id,role,content,sender_id,created_at) SELECT gen_random_uuid(),$1,'analyst','Histórico extenso',$2,now()-(110-g)*interval '1 millisecond' FROM generate_series(1,105) g",
      [id, demoAnalyst.sub],
    );
    await request(baseA, `conversations/${id}/transitions`, analyst, {
      action: 'release',
    });
    const sent = await request(baseA, `conversations/${id}/messages`, ana, {
      requestId: randomUUID(),
      content: 'Mensagem atual após histórico extenso',
    });
    expect(sent.status).toBe(202);
    const repository = new PostgresConversaRepository(dbA);
    const snapshot = await repository.processingSnapshot(sent.data.id);
    expect(snapshot!.messages.at(-1)!.id).toBe(sent.data.id);
    await request(baseA, `conversations/${id}/transitions`, ana, {
      action: 'handoff',
    });
  });
  it('reconcilia job perdido no Redis preservando o UUID e sem duplicar resposta', async () => {
    const id = (await request(baseA, 'conversations', ana, {})).data.id;
    const sent = await request(baseA, `conversations/${id}/messages`, ana, {
      requestId: randomUUID(),
      content: 'Mensagem aguardando recuperação da fila',
    });
    await dbA.query(
      "UPDATE outbox SET published_at=now()-interval '1 minute',checked_at=NULL WHERE id=$1",
      [sent.data.id],
    );
    const queue = new Queue(AGENT_QUEUE, {
      connection: { host: '127.0.0.1', port: 56379 },
    });
    try {
      expect(await queue.getJob(sent.data.id)).toBeUndefined();
      worker = await NestFactory.createApplicationContext(WorkerModule, {
        logger: false,
      });
      await waitFor(
        async () => {
          expect(
            (await request(baseA, `conversations/${id}`, ana)).data.conversation
              .state,
          ).toBe('waiting');
        },
        { timeout: 10000, interval: 100 },
      );
      const job = await queue.getJob(sent.data.id);
      expect(job!.id).toBe(sent.data.id);
      expect(
        (await request(baseA, `conversations/${id}`, ana)).data.messages.filter(
          (m: { role: string }) => m.role === 'assistant',
        ),
      ).toHaveLength(1);
    } finally {
      await worker?.close();
      worker = undefined;
      await queue.close();
    }
  });
  it('reprocessa failed sem resposta após falha de persistência no fallback, com pedido durável e auditado', async () => {
    expect((await request(baseA, 'operations/queues', ana)).status).toBe(403);
    worker = await NestFactory.createApplicationContext(WorkerModule, {
      logger: false,
    });
    const publisher = worker.get(OutboxPublisher);
    publisher.onModuleDestroy();
    const interpreter = worker.get(Interpreter);
    const repository = worker.get<
      import('../src/modules/conversa/domain/repositories/conversa.repository.js').ConversaRepository
    >(
      (
        await import('../src/modules/conversa/domain/repositories/conversa.repository.js')
      ).ConversaRepository,
    );
    const failInterpret = jest
      .spyOn(interpreter, 'interpret')
      .mockRejectedValue(new Error('Simulated provider failure'));
    const failPersist = jest
      .spyOn(repository, 'complete')
      .mockRejectedValue(
        new Error('Simulated database failure during fallback'),
      );
    const id = (await request(baseA, 'conversations', ana, {})).data.id;
    const sent = await request(baseA, `conversations/${id}/messages`, ana, {
      requestId: randomUUID(),
      content: 'Reprocessamento após falha combinada',
    });
    const queue = worker.get<Queue>(getQueueToken(AGENT_QUEUE));
    try {
      await publisher.publish();
      await waitFor(
        async () => {
          expect(await (await queue.getJob(sent.data.id))!.getState()).toBe(
            'failed',
          );
        },
        { timeout: 10000, interval: 100 },
      );
      expect(
        (await request(baseA, `conversations/${id}`, ana)).data.messages,
      ).toHaveLength(1);
      failInterpret.mockRestore();
      failPersist.mockRestore();
      const success = jest.spyOn(interpreter, 'interpret').mockResolvedValue({
        intent: 'clarify',
        confidence: 1,
        reason: 'Retomada controlada',
        query: '',
      });
      const body = { requestId: randomUUID() };
      expect(
        (
          await request(
            baseA,
            `operations/messages/${sent.data.id}/retry`,
            ana,
            body,
          )
        ).status,
      ).toBe(403);
      const retry = await request(
        baseA,
        `operations/messages/${sent.data.id}/retry`,
        analyst,
        body,
      );
      expect(retry.status).toBe(202);
      expect(retry.data.messageId).toBe(sent.data.id);
      expect(
        (
          await request(
            baseA,
            `operations/messages/${sent.data.id}/retry`,
            analyst,
            body,
          )
        ).data,
      ).toEqual(retry.data);
      await publisher.publish();
      await waitFor(
        async () => {
          expect(
            (await request(baseA, `conversations/${id}`, ana)).data.messages,
          ).toHaveLength(2);
        },
        { timeout: 5000, interval: 100 },
      );
      success.mockRestore();
      expect(
        (
          await request(
            baseA,
            `operations/messages/${sent.data.id}/retry`,
            analyst,
            { requestId: randomUUID() },
          )
        ).status,
      ).toBe(409);
      const metrics = await request(baseA, 'operations/queues', analyst);
      expect(metrics.status).toBe(200);
      expect(metrics.data.queue.available).toBe(true);
      expect(metrics.data.outbox.completed).toBeGreaterThan(0);
    } finally {
      failInterpret.mockRestore();
      failPersist.mockRestore();
      await worker?.close();
      worker = undefined;
    }
  });
  it('histórico, tickets e job pendente sobrevivem ao reinício de PostgreSQL e Redis', async () => {
    const id = (await request(baseA, 'conversations', ana, {})).data.id;
    const sent = await request(baseA, `conversations/${id}/messages`, ana, {
      requestId: randomUUID(),
      content: 'Contexto persistente antes de reiniciar containers',
    });
    const queue = new Queue(AGENT_QUEUE, {
      connection: { host: '127.0.0.1', port: 56379 },
    });
    queue.on('error', () => undefined);
    try {
      await queue.add(
        'process-message',
        { messageId: sent.data.id },
        { jobId: sent.data.id },
      );
      const before = (
        await dbC.query('SELECT count(*)::int total FROM tickets')
      )[0].total;
      await promisify(execFile)('docker', [
        'compose',
        '-f',
        'compose.integration.yaml',
        'restart',
        'postgres',
        'redis',
      ]);
      await waitFor(
        async () => {
          expect(
            (
              await dbA.query(
                'SELECT count(*)::int total FROM messages WHERE conversation_id=$1',
                [id],
              )
            )[0].total,
          ).toBe(1);
          expect(
            (await dbC.query('SELECT count(*)::int total FROM tickets'))[0]
              .total,
          ).toBe(before);
        },
        { timeout: 10000, interval: 250 },
      );
      expect((await queue.getJob(sent.data.id))!.id).toBe(sent.data.id);
      expect(
        (await request(baseA, `conversations/${id}`, ana)).data.messages[0]
          .content,
      ).toContain('reiniciar containers');
    } finally {
      await queue.close();
    }
  }, 30000);
});

async function waitFor(
  assertion: () => Promise<void>,
  options: { timeout: number; interval: number },
): Promise<void> {
  const deadline = Date.now() + options.timeout;
  while (true) {
    try {
      await assertion();
      return;
    } catch (error) {
      if (Date.now() >= deadline) throw error;
    }
    await delay(options.interval);
  }
}

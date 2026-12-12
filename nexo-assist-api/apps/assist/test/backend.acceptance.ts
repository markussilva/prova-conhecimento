import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { Queue } from 'bullmq';
import { OutboxPublisher } from '../src/infrastructure/queues/outbox.publisher.js';
import { AGENT_QUEUE } from '../src/infrastructure/queues/constants.js';
import 'reflect-metadata';
import { setTimeout as delay } from 'node:timers/promises';
import { afterAll, beforeAll, describe, expect, it, jest } from '@jest/globals';
import { NestFactory } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import type { INestApplication } from '@nestjs/common';
import type { DataSource } from 'typeorm';
import { demoEmployees, demoAnalyst } from '@nexo/auth';
import { AppModule } from '../src/app.module.js';
import { createDataSource } from '../src/infrastructure/database/data-source.js';
import { PostgresConversaRepository } from '../src/modules/conversa/infrastructure/repositories/postgres-conversa.repository.js';
process.env.NODE_ENV = 'test';
process.env.REDIS_HOST = '127.0.0.1';
process.env.REDIS_PORT = '56379';
process.env.ASSIST_DATABASE_URL =
  'postgresql://nexo_test:nexo_test@127.0.0.1:55432/assist_test';
process.env.CHAMADOS_DATABASE_URL =
  'postgresql://nexo_test:nexo_test@127.0.0.1:55432/chamados_test';
process.env.JWT_SECRET = 'acceptance-only-secret-with-more-than-32-characters';
process.env.CHAMADOS_API_URL = 'http://127.0.0.1:3001';
process.env.LLM_MODE = 'disabled';
let app: INestApplication;
let db: DataSource;
let base: string;
let token: string;
const employee = demoEmployees[0]!;
beforeAll(async () => {
  db = await createDataSource().initialize();
  await db.runMigrations();
  app = await NestFactory.create(AppModule, { logger: false });
  app.setGlobalPrefix('api/v1');
  await app.listen(0, '127.0.0.1');
  base = await app.getUrl();
  token = await app.get(JwtService).signAsync(employee);
});
afterAll(async () => {
  await app?.close();
  if (db?.isInitialized) await db.destroy();
});
describe('aceite de regressões identificadas na revisão (sem LLM)', () => {
  it('handoff automático deve levar resumo do problema ao analista', async () => {
    const repo = new PostgresConversaRepository(db);
    const conversation = await repo.create(employee.sub);
    const message = await repo.send(
      conversation.id,
      employee.sub,
      crypto.randomUUID(),
      'Minha VPN não conecta no Windows 11 desde a manhã.',
    );
    await repo.complete(
      message.id,
      conversation.version,
      'Sua conversa foi encaminhada para um analista.',
      {
        intent: 'handoff',
        action: 'handoff',
        confidence: 0,
        reason: 'Modelo desabilitado',
        ruleIds: ['RN-07'],
        sourceIds: [],
        promptVersion: 'test',
        model: 'none',
      },
      true,
    );
    const snapshot = await repo.read(conversation.id, employee);
    expect(snapshot.conversation.state).toBe('waiting');
    expect(snapshot.conversation.summary).toContain('VPN');
    expect(snapshot.conversation.summary).toContain('Windows 11');
  });
  it('SSE deve encerrar acesso ao expirar o JWT', async () => {
    const repo = new PostgresConversaRepository(db);
    const conversation = await repo.create(employee.sub);
    const jwt = app.get(JwtService);
    const shortToken = await jwt.signAsync(employee, { expiresIn: 2 });
    const expiration = jwt.decode<{ exp: number }>(shortToken).exp;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    let reader: ReadableStreamDefaultReader<Uint8Array> | undefined;
    try {
      const response = await fetch(
        `${base}/api/v1/conversations/${conversation.id}/events`,
        {
          headers: { authorization: `Bearer ${shortToken}` },
          signal: controller.signal,
        },
      );
      expect(response.status).toBe(200);
      reader = response.body!.getReader();
      let buffer = '';
      const decoder = new TextDecoder();
      async function nextSnapshot(): Promise<unknown | null> {
        while (true) {
          const delimiter = buffer.indexOf('\n\n');
          if (delimiter >= 0) {
            const event = buffer.slice(0, delimiter);
            buffer = buffer.slice(delimiter + 2);
            const data = event
              .split('\n')
              .find((line) => line.startsWith('data: '));
            if (data) return JSON.parse(data.slice(6));
          } else {
            const chunk = await reader!.read();
            if (chunk.done) return null;
            buffer += decoder
              .decode(chunk.value, { stream: true })
              .replaceAll('\r\n', '\n');
          }
        }
      }
      expect(await nextSnapshot()).not.toBeNull();
      await delay(Math.max(0, expiration * 1000 - Date.now() + 150));
      const changed = await fetch(
        `${base}/api/v1/conversations/${conversation.id}/transitions`,
        {
          method: 'POST',
          headers: {
            authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            action: 'handoff',
            summary: 'Atualização após expiração',
          }),
        },
      );
      expect(changed.status).toBe(201);
      expect(await nextSnapshot()).toBeNull();
    } finally {
      controller.abort();
      clearTimeout(timeout);
      await reader?.cancel().catch(() => undefined);
    }
  });
  it('handoff manual deve continuar disponível durante indisponibilidade real do Redis', async () => {
    const docker = promisify(execFile);
    const repo = new PostgresConversaRepository(db);
    const conversation = await repo.create(employee.sub);
    const pendingMessage = await repo.send(
      conversation.id,
      employee.sub,
      crypto.randomUUID(),
      'Preciso de um analista mesmo com Redis indisponível',
    );
    const queue = new Queue(AGENT_QUEUE, {
      connection: { host: '127.0.0.1', port: 56379 },
    });
    queue.on('error', () => undefined);
    await queue.waitUntilReady();
    const publisher = new OutboxPublisher(db, queue);
    const lookup = jest.spyOn(queue, 'getJob');
    let publication: Promise<void> | undefined;
    let restarted = false;
    try {
      await docker('docker', [
        'compose',
        '-f',
        'compose.integration.yaml',
        'stop',
        'redis',
      ]);
      const admin = await app.get(JwtService).signAsync(demoAnalyst);
      const metrics = await fetch(`${base}/api/v1/operations/queues`, {
        headers: { authorization: `Bearer ${admin}` },
      });
      expect(metrics.status).toBe(200);
      expect((await metrics.json()).queue.available).toBe(false);
      const retry = await fetch(
        `${base}/api/v1/operations/messages/${pendingMessage.id}/retry`,
        {
          method: 'POST',
          headers: {
            authorization: `Bearer ${admin}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ requestId: crypto.randomUUID() }),
          signal: AbortSignal.timeout(1000),
        },
      );
      expect(retry.status).toBe(202);
      publication = publisher.publish();
      const deadline = Date.now() + 3000;
      while (true) {
        if (lookup.mock.calls.length > 0) break;
        if (Date.now() > deadline)
          throw new Error('Publisher did not try Redis');
        await delay(50);
      }
      const response = await fetch(
        `${base}/api/v1/conversations/${conversation.id}/transitions`,
        {
          method: 'POST',
          headers: {
            authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ action: 'handoff' }),
          signal: AbortSignal.timeout(1000),
        },
      );
      expect(response.status).toBe(201);
    } finally {
      try {
        await docker('docker', [
          'compose',
          '-f',
          'compose.integration.yaml',
          'start',
          'redis',
        ]);
        restarted = true;
      } finally {
        if (restarted) await publication;
        await queue.close();
      }
    }
  }, 30000);
});

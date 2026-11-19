import { Injectable, type OnModuleDestroy } from '@nestjs/common';
import { Queue } from 'bullmq';
import { readEnvironment } from '@nexo/shared';
import { AGENT_QUEUE } from '../../../../infrastructure/queues/constants.js';
import {
  QueueInspector,
  type QueueSnapshot,
} from '../../domain/operacoes.repository.js';
class InspectionQueue extends Queue {
  async forceClose(): Promise<void> {
    this.closing = this.connection.close(true);
    await this.closing;
    this.closed = true;
  }
}
@Injectable()
export class RedisQueueInspector
  extends QueueInspector
  implements OnModuleDestroy
{
  private queue?: InspectionQueue;
  async inspect(): Promise<QueueSnapshot | null> {
    if (!this.queue) {
      const env = readEnvironment();
      this.queue = new InspectionQueue(AGENT_QUEUE, {
        connection: {
          host: env.REDIS_HOST,
          port: env.REDIS_PORT,
          maxRetriesPerRequest: 1,
          enableOfflineQueue: false,
          connectTimeout: 1000,
        },
      });
      this.queue.on('error', () => undefined);
    }
    const queue = this.queue;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let snapshot: QueueSnapshot | null = null;
    try {
      snapshot = await Promise.race([
        (async () => {
          const counts = await queue.getJobCounts(
            'waiting',
            'active',
            'delayed',
            'failed',
            'completed',
          );
          const jobs = await queue.getJobs('failed', 0, 49);
          return {
            counts,
            failed: jobs.map((job) => ({
              id: job.id ?? '',
              attemptsMade: job.attemptsMade,
              finishedOn: job.finishedOn ?? null,
            })),
          };
        })(),
        new Promise<null>((resolve) => {
          timer = setTimeout(() => resolve(null), 1000);
        }),
      ]);
    } catch {
      snapshot = null;
    } finally {
      if (timer) clearTimeout(timer);
    }
    if (snapshot === null) {
      if (this.queue === queue) this.queue = undefined;
      await queue.forceClose();
    }
    return snapshot;
  }
  async onModuleDestroy(): Promise<void> {
    if (this.queue) await this.queue.forceClose();
  }
}

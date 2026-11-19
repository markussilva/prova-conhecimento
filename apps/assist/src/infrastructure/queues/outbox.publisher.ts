import {
  Inject,
  Injectable,
  Logger,
  type OnModuleDestroy,
  type OnModuleInit,
} from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { DataSource } from 'typeorm';
import { AGENT_QUEUE, jobOptions } from './constants.js';
@Injectable()
export class OutboxPublisher implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(OutboxPublisher.name);
  private timer?: ReturnType<typeof setInterval>;
  private busy = false;
  constructor(
    @Inject(DataSource) private readonly db: DataSource,
    @InjectQueue(AGENT_QUEUE) private readonly queue: Queue,
  ) {}
  onModuleInit(): void {
    this.timer = setInterval(() => {
      void this.publish();
    }, 1000);
  }
  onModuleDestroy(): void {
    if (this.timer) clearInterval(this.timer);
  }
  async publish(): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    try {
      // Reconcile published but unanswered messages too: Redis may have lost jobs.
      // No database transaction/lock is held while waiting for the broker.
      const pending: { id: string; replay_token: string | null }[] =
        await this.db.query(
          `SELECT o.id,o.replay_token FROM outbox o JOIN conversations c ON c.id=o.conversation_id
         WHERE o.canceled_at IS NULL AND c.state='agent'
           AND NOT EXISTS(SELECT 1 FROM messages r WHERE r.reply_to=o.id)
           AND (o.published_at IS NULL OR o.replay_token IS NOT NULL OR o.checked_at IS NULL OR o.checked_at<now()-interval '10 seconds')
         ORDER BY (o.published_at IS NULL OR o.replay_token IS NOT NULL) DESC,o.checked_at ASC NULLS FIRST,o.created_at LIMIT 20`,
        );
      for (const event of pending) {
        const job = await this.queue.getJob(event.id);
        if (!job)
          await this.queue.add(
            'process-message',
            { messageId: event.id },
            { ...jobOptions, jobId: event.id },
          );
        else {
          const state = await job.getState();
          if (state === 'failed' && event.replay_token)
            await job.retry('failed', { resetAttemptsMade: true });
          else if (state === 'completed')
            await job.retry('completed', { resetAttemptsMade: true });
          // Failed jobs are not retried without an explicit durable operator request.
        }
        await this.db.query(
          'UPDATE outbox SET published_at=now(),checked_at=now(),replay_token=NULL WHERE id=$1 AND canceled_at IS NULL AND replay_token IS NOT DISTINCT FROM $2::uuid',
          [event.id, event.replay_token],
        );
      }
    } catch {
      this.logger.error(
        'Outbox publication failed; pending records will be retried',
      );
    } finally {
      this.busy = false;
    }
  }
}

import { ConversaRepository } from '../../modules/conversa/domain/repositories/conversa.repository.js';
import { Inject, Logger } from '@nestjs/common';
import { OnWorkerEvent, Processor, WorkerHost } from '@nestjs/bullmq';
import { Job } from 'bullmq';
import { AGENT_QUEUE } from './constants.js';
import { ProcessarMensagemUseCase } from '../../modules/agent/application/usecases/processar-mensagem.usecase.js';
@Processor(AGENT_QUEUE, { concurrency: 4 })
export class AgentProcessor extends WorkerHost {
  private readonly logger = new Logger(AgentProcessor.name);
  constructor(
    @Inject(ProcessarMensagemUseCase)
    private readonly useCase: ProcessarMensagemUseCase,
    @Inject(ConversaRepository)
    private readonly conversations: ConversaRepository,
  ) {
    super();
  }
  async process(job: Job<{ messageId: string }>): Promise<void> {
    await this.useCase.execute(job.data.messageId);
  }
  @OnWorkerEvent('failed') async failed(
    job: Job<{ messageId: string }> | undefined,
  ): Promise<void> {
    if (job && job.attemptsMade >= (job.opts.attempts ?? 1)) {
      try {
        const snapshot = await this.conversations.processingSnapshot(
          job.data.messageId,
        );
        if (snapshot)
          await this.conversations.complete(
            job.data.messageId,
            snapshot.conversation.version,
            'O serviço está indisponível. Encaminhei sua conversa para um analista.',
            {
              intent: 'unavailable',
              action: 'handoff',
              confidence: 0,
              reason: 'Tentativas de processamento esgotadas.',
              ruleIds: ['RN-07', 'RN-12'],
              sourceIds: [],
              promptVersion: 'system-v1',
              model: 'none',
            },
            true,
          );
      } catch {
        this.logger.error(
          'Failure handoff could not be persisted; manual recovery required',
        );
      }
    }
    this.logger.error({
      jobId: job?.id,
      attempts: job?.attemptsMade,
      message: 'Processing failed; inspect retained failed job',
    });
  }
}

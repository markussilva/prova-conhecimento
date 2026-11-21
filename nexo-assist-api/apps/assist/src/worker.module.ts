import { ConduzirChamadoUseCase } from './modules/agent/application/usecases/conduzir-chamado.usecase.js';
import { AuthModule } from '@nexo/auth';
import { ChamadosGateway } from './modules/agent/domain/chamados.gateway.js';
import { HttpChamadosGateway } from './modules/agent/infrastructure/clients/http-chamados.gateway.js';
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BullModule } from '@nestjs/bullmq';
import { readEnvironment } from '@nexo/shared';
import {
  Interpreter,
  MastraInterpreter,
  DisabledInterpreter,
} from '@nexo/agent';
import { databaseOptions } from './infrastructure/database/data-source.js';
import { ConversaModule } from './modules/conversa/conversa.module.js';
import { ProcessarMensagemUseCase } from './modules/agent/application/usecases/processar-mensagem.usecase.js';
import { AGENT_QUEUE } from './infrastructure/queues/constants.js';
import { AgentProcessor } from './infrastructure/queues/agent.processor.js';
import { OutboxPublisher } from './infrastructure/queues/outbox.publisher.js';
@Module({
  imports: [
    TypeOrmModule.forRootAsync({ useFactory: databaseOptions }),
    ConversaModule,
    AuthModule,
    BullModule.forRootAsync({
      useFactory: () => ({
        connection: {
          host: readEnvironment().REDIS_HOST,
          port: readEnvironment().REDIS_PORT,
        },
      }),
    }),
    BullModule.registerQueue({ name: AGENT_QUEUE }),
  ],
  providers: [
    { provide: ChamadosGateway, useClass: HttpChamadosGateway },
    OutboxPublisher,
    AgentProcessor,
    ProcessarMensagemUseCase,
    ConduzirChamadoUseCase,
    {
      provide: Interpreter,
      useFactory: () => {
        const env = readEnvironment();
        return env.LLM_MODE === 'mastra'
          ? new MastraInterpreter(env.LLM_MODEL)
          : new DisabledInterpreter();
      },
    },
  ],
})
export class WorkerModule {}

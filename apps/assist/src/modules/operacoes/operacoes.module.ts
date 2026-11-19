import { Module } from '@nestjs/common';
import { AuthModule } from '@nexo/auth';
import {
  OperacoesRepository,
  QueueInspector,
} from './domain/operacoes.repository.js';
import { PostgresOperacoesRepository } from './infrastructure/repositories/postgres-operacoes.repository.js';
import { RedisQueueInspector } from './infrastructure/queues/redis-queue.inspector.js';
import { OperacoesController } from './infrastructure/controllers/operacoes.controller.js';
import { ConsultarFilasUseCase } from './application/usecases/consultar-filas.usecase.js';
import { SolicitarReprocessamentoUseCase } from './application/usecases/solicitar-reprocessamento.usecase.js';
@Module({
  imports: [AuthModule],
  controllers: [OperacoesController],
  providers: [
    ConsultarFilasUseCase,
    SolicitarReprocessamentoUseCase,
    { provide: OperacoesRepository, useClass: PostgresOperacoesRepository },
    { provide: QueueInspector, useClass: RedisQueueInspector },
  ],
})
export class OperacoesModule {}

import { Module } from '@nestjs/common';
import { AuthModule } from '@nexo/auth';
import { ConhecimentoController } from './infrastructure/controllers/conhecimento.controller.js';
import { BuscarArtigosUseCase } from './application/usecases/buscar-artigos.usecase.js';
import { ConhecimentoRepository } from './domain/repositories/conhecimento.repository.js';
import { PostgresConhecimentoRepository } from './infrastructure/repositories/postgres-conhecimento.repository.js';
@Module({
  imports: [AuthModule],
  controllers: [ConhecimentoController],
  providers: [
    BuscarArtigosUseCase,
    {
      provide: ConhecimentoRepository,
      useClass: PostgresConhecimentoRepository,
    },
  ],
})
export class ConhecimentoModule {}

import { OperarChamadoUseCase } from './application/usecases/operar-chamado.usecase.js';
import { ConsultarHistoricoChamadoUseCase } from './application/usecases/consultar-historico-chamado.usecase.js';
import { Module } from '@nestjs/common';
import { AuthModule } from '@nexo/auth';
import { ChamadoController } from './infrastructure/controllers/chamado.controller.js';
import { ChamadoRepository } from './domain/repositories/chamado.repository.js';
import { PostgresChamadoRepository } from './infrastructure/repositories/postgres-chamado.repository.js';
import { ListarChamadosUseCase } from './application/usecases/listar-chamados.usecase.js';
import { PrepararRascunhoUseCase } from './application/usecases/preparar-rascunho.usecase.js';
import { ConfirmarRascunhoUseCase } from './application/usecases/confirmar-rascunho.usecase.js';
@Module({
  imports: [AuthModule],
  controllers: [ChamadoController],
  providers: [
    OperarChamadoUseCase,
    ConsultarHistoricoChamadoUseCase,
    ListarChamadosUseCase,
    PrepararRascunhoUseCase,
    ConfirmarRascunhoUseCase,
    { provide: ChamadoRepository, useClass: PostgresChamadoRepository },
  ],
})
export class ChamadoModule {}

import { OperarChamadoAtendimentoUseCase } from './application/usecases/operar-chamado-atendimento.usecase.js';
import { EnviarMensagemHumanaUseCase } from './application/usecases/enviar-mensagem-humana.usecase.js';
import { ConsultarChamadosAtendimentoUseCase } from './application/usecases/consultar-chamados-atendimento.usecase.js';
import { ChamadosGateway } from '../agent/domain/chamados.gateway.js';
import { HttpChamadosGateway } from '../agent/infrastructure/clients/http-chamados.gateway.js';
import { EnviarComandoUseCase } from './application/usecases/enviar-comando.usecase.js';
import { Module } from '@nestjs/common';
import { AuthModule } from '@nexo/auth';
import { ConversaController } from './infrastructure/controllers/conversa.controller.js';
import { ConversaRepository } from './domain/repositories/conversa.repository.js';
import { PostgresConversaRepository } from './infrastructure/repositories/postgres-conversa.repository.js';
import { CriarConversaUseCase } from './application/usecases/criar-conversa.usecase.js';
import { ListarConversasUseCase } from './application/usecases/listar-conversas.usecase.js';
import { ConsultarConversaUseCase } from './application/usecases/consultar-conversa.usecase.js';
import { EnviarMensagemUseCase } from './application/usecases/enviar-mensagem.usecase.js';
import { TransicionarConversaUseCase } from './application/usecases/transicionar-conversa.usecase.js';
@Module({
  imports: [AuthModule],
  controllers: [ConversaController],
  providers: [
    OperarChamadoAtendimentoUseCase,
    EnviarMensagemHumanaUseCase,
    ConsultarChamadosAtendimentoUseCase,
    { provide: ChamadosGateway, useClass: HttpChamadosGateway },
    EnviarComandoUseCase,
    CriarConversaUseCase,
    ListarConversasUseCase,
    ConsultarConversaUseCase,
    EnviarMensagemUseCase,
    TransicionarConversaUseCase,
    { provide: ConversaRepository, useClass: PostgresConversaRepository },
  ],
  exports: [ConversaRepository],
})
export class ConversaModule {}

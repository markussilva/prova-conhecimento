import { ForbiddenException, Inject, Injectable } from '@nestjs/common';
import type { Principal } from '@nexo/shared';
import { ConversaRepository } from '../../domain/repositories/conversa.repository.js';
import { ChamadosGateway } from '../../../agent/domain/chamados.gateway.js';
@Injectable()
export class ConsultarChamadosAtendimentoUseCase {
  constructor(
    @Inject(ConversaRepository) private readonly repository: ConversaRepository,
    @Inject(ChamadosGateway) private readonly chamados: ChamadosGateway,
  ) {}
  async execute(id: string, principal: Principal) {
    if (principal.role !== 'analyst') throw new ForbiddenException();
    const { conversation } = await this.repository.read(id, principal);
    if (
      conversation.state !== 'human' ||
      conversation.analyst_id !== principal.sub
    )
      throw new ForbiddenException();
    return this.chamados.tickets({
      sub: conversation.owner_id,
      role: 'employee',
      email: 'delegated@nexo.example',
    });
  }
}

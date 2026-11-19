import {
  ConflictException,
  NotFoundException,
  ServiceUnavailableException,
  Inject,
  Injectable,
} from '@nestjs/common';
import type { Principal, TicketAction } from '@nexo/shared';
import { ConversaRepository } from '../../domain/repositories/conversa.repository.js';
import {
  ChamadosGateway,
  DraftConflictError,
  ChamadoNotFoundError,
  ChamadosUnavailableError,
} from '../../../agent/domain/chamados.gateway.js';
@Injectable()
export class OperarChamadoAtendimentoUseCase {
  constructor(
    @Inject(ConversaRepository) private readonly repository: ConversaRepository,
    @Inject(ChamadosGateway) private readonly chamados: ChamadosGateway,
  ) {}
  async execute(
    id: string,
    ticketId: string,
    principal: Principal,
    action: TicketAction,
  ) {
    try {
      return await this.repository.withAttendance(id, principal, (ownerId) =>
        this.chamados.operate(
          {
            sub: ownerId,
            role: 'employee',
            email: 'delegated@nexo.example',
            attendance: {
              conversationId: id,
              analystId: principal.sub,
              ticketId,
            },
          },
          ticketId,
          action,
        ),
      );
    } catch (error) {
      if (error instanceof DraftConflictError)
        throw new ConflictException('TICKET_CONFLICT');
      if (error instanceof ChamadoNotFoundError) throw new NotFoundException();
      if (error instanceof ChamadosUnavailableError)
        throw new ServiceUnavailableException('LEGACY_UNAVAILABLE');
      throw error;
    }
  }
}

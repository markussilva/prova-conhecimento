import { ForbiddenException, Inject, Injectable } from '@nestjs/common';
import type { Principal, TicketAction } from '@nexo/shared';
import { ChamadoRepository } from '../../domain/repositories/chamado.repository.js';
@Injectable()
export class OperarChamadoUseCase {
  constructor(
    @Inject(ChamadoRepository) private readonly repository: ChamadoRepository,
  ) {}
  execute(principal: Principal, ticketId: string, action: TicketAction) {
    if (
      principal.role !== 'employee' ||
      !principal.attendance ||
      principal.attendance.ticketId !== ticketId
    )
      throw new ForbiddenException('ATTENDANCE_DELEGATION_REQUIRED');
    return this.repository.operate(
      principal.sub,
      ticketId,
      principal.attendance,
      action,
    );
  }
}

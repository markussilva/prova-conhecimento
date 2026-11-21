import { Inject, Injectable } from '@nestjs/common';
import { ChamadoRepository } from '../../domain/repositories/chamado.repository.js';
@Injectable()
export class ConsultarHistoricoChamadoUseCase {
  constructor(
    @Inject(ChamadoRepository) private readonly repository: ChamadoRepository,
  ) {}
  execute(ownerId: string, ticketId: string) {
    return this.repository.history(ownerId, ticketId);
  }
}

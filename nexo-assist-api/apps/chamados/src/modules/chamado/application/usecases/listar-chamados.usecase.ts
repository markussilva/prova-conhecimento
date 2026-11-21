import type { Pagination } from '@nexo/shared';
import { Inject, Injectable } from '@nestjs/common';

import type { Ticket } from '../../domain/entities/chamado.entity.js';
import { ChamadoRepository } from '../../domain/repositories/chamado.repository.js';
@Injectable()
export class ListarChamadosUseCase {
  constructor(
    @Inject(ChamadoRepository) private readonly repository: ChamadoRepository,
  ) {}
  execute(ownerId: string, page?: Pagination): Promise<Ticket[]> {
    return this.repository.list(ownerId, page);
  }
}

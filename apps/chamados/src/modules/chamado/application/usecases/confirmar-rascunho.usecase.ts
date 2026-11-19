import { Inject, Injectable } from '@nestjs/common';

import type { Ticket } from '../../domain/entities/chamado.entity.js';
import { ChamadoRepository } from '../../domain/repositories/chamado.repository.js';
@Injectable()
export class ConfirmarRascunhoUseCase {
  constructor(
    @Inject(ChamadoRepository) private readonly repository: ChamadoRepository,
  ) {}
  execute(ownerId: string, draftId: string): Promise<Ticket> {
    return this.repository.confirm(ownerId, draftId);
  }
}

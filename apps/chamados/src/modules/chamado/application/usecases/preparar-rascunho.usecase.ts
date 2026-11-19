import { Inject, Injectable } from '@nestjs/common';
import type { TicketDraft } from '@nexo/shared';
import type { StoredDraft } from '../../domain/entities/chamado.entity.js';
import { ChamadoRepository } from '../../domain/repositories/chamado.repository.js';
@Injectable()
export class PrepararRascunhoUseCase {
  constructor(
    @Inject(ChamadoRepository) private readonly repository: ChamadoRepository,
  ) {}
  execute(ownerId: string, payload: TicketDraft): Promise<StoredDraft> {
    return this.repository.prepare(ownerId, payload);
  }
}

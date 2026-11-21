import { ForbiddenException, Inject, Injectable } from '@nestjs/common';
import type { Principal } from '@nexo/shared';
import {
  OperacoesRepository,
  QueueInspector,
} from '../../domain/operacoes.repository.js';
@Injectable()
export class ConsultarFilasUseCase {
  constructor(
    @Inject(OperacoesRepository)
    private readonly repository: OperacoesRepository,
    @Inject(QueueInspector) private readonly inspector: QueueInspector,
  ) {}
  async execute(principal: Principal) {
    if (principal.role !== 'analyst') throw new ForbiddenException();
    const outbox = await this.repository.stats();
    const queue = await this.inspector.inspect();
    return {
      outbox,
      queue: {
        available: queue !== null,
        counts: queue?.counts ?? null,
        failed: queue?.failed ?? [],
      },
    };
  }
}

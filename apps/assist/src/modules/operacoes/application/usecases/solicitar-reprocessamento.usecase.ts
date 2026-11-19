import { ForbiddenException, Inject, Injectable } from '@nestjs/common';
import type { Principal } from '@nexo/shared';
import { OperacoesRepository } from '../../domain/operacoes.repository.js';
@Injectable()
export class SolicitarReprocessamentoUseCase {
  constructor(
    @Inject(OperacoesRepository)
    private readonly repository: OperacoesRepository,
  ) {}
  execute(principal: Principal, messageId: string, requestId: string) {
    if (principal.role !== 'analyst') throw new ForbiddenException();
    return this.repository.retry(messageId, principal.sub, requestId);
  }
}

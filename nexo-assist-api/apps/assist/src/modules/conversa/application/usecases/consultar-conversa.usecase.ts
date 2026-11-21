import { Inject, Injectable } from '@nestjs/common';
import type { Principal, Pagination } from '@nexo/shared';
import type { ConversationSnapshot } from '../../domain/entities/conversa.entity.js';
import { ConversaRepository } from '../../domain/repositories/conversa.repository.js';
@Injectable()
export class ConsultarConversaUseCase {
  constructor(
    @Inject(ConversaRepository) private readonly repository: ConversaRepository,
  ) {}
  execute(
    id: string,
    principal: Principal,
    page?: Pagination,
  ): Promise<ConversationSnapshot> {
    return this.repository.read(id, principal, page);
  }
}

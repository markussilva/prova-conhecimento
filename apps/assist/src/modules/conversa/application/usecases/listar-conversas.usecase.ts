import { Inject, Injectable } from '@nestjs/common';
import type { Principal } from '@nexo/shared';
import type {
  Conversation,
  ConversationFilters,
} from '../../domain/entities/conversa.entity.js';
import { ConversaRepository } from '../../domain/repositories/conversa.repository.js';
@Injectable()
export class ListarConversasUseCase {
  constructor(
    @Inject(ConversaRepository) private readonly repository: ConversaRepository,
  ) {}
  execute(
    principal: Principal,
    filters?: ConversationFilters,
  ): Promise<Conversation[]> {
    return this.repository.list(principal, filters);
  }
}

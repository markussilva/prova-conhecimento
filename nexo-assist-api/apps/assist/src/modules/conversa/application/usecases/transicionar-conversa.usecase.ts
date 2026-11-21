import { Inject, Injectable } from '@nestjs/common';
import type { Principal } from '@nexo/shared';
import type { Conversation } from '../../domain/entities/conversa.entity.js';
import { ConversaRepository } from '../../domain/repositories/conversa.repository.js';
@Injectable()
export class TransicionarConversaUseCase {
  constructor(
    @Inject(ConversaRepository) private readonly repository: ConversaRepository,
  ) {}
  execute(
    id: string,
    principal: Principal,
    action: 'handoff' | 'claim' | 'release' | 'close',
    summary?: string,
  ): Promise<Conversation> {
    return this.repository.transition(id, principal, action, summary);
  }
}

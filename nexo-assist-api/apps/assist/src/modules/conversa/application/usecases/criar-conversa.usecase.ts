import { Inject, Injectable } from '@nestjs/common';

import type { Conversation } from '../../domain/entities/conversa.entity.js';
import { ConversaRepository } from '../../domain/repositories/conversa.repository.js';
@Injectable()
export class CriarConversaUseCase {
  constructor(
    @Inject(ConversaRepository) private readonly repository: ConversaRepository,
  ) {}
  execute(ownerId: string): Promise<Conversation> {
    return this.repository.create(ownerId);
  }
}

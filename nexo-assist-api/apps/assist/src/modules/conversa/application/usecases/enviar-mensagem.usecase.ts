import { Inject, Injectable } from '@nestjs/common';

import type { Message } from '../../domain/entities/conversa.entity.js';
import { ConversaRepository } from '../../domain/repositories/conversa.repository.js';
@Injectable()
export class EnviarMensagemUseCase {
  constructor(
    @Inject(ConversaRepository) private readonly repository: ConversaRepository,
  ) {}
  execute(
    id: string,
    ownerId: string,
    requestId: string,
    content: string,
  ): Promise<Message> {
    return this.repository.send(id, ownerId, requestId, content);
  }
}

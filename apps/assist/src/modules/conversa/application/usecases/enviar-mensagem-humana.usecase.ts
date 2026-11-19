import { Inject, Injectable } from '@nestjs/common';
import type { Principal } from '@nexo/shared';
import { ConversaRepository } from '../../domain/repositories/conversa.repository.js';
@Injectable()
export class EnviarMensagemHumanaUseCase {
  constructor(
    @Inject(ConversaRepository) private readonly repository: ConversaRepository,
  ) {}
  execute(
    id: string,
    principal: Principal,
    requestId: string,
    content: string,
  ) {
    return this.repository.sendHuman(id, principal, requestId, content);
  }
}

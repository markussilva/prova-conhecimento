import { Inject, Injectable } from '@nestjs/common';
import type { ConversationCommand } from '@nexo/shared';
import { ConversaRepository } from '../../domain/repositories/conversa.repository.js';
@Injectable()
export class EnviarComandoUseCase {
  constructor(
    @Inject(ConversaRepository) private readonly repository: ConversaRepository,
  ) {}
  execute(
    id: string,
    ownerId: string,
    requestId: string,
    command: ConversationCommand,
  ) {
    const label =
      command.type === 'confirm_draft'
        ? 'Confirmo o rascunho apresentado.'
        : command.type === 'cancel_draft'
          ? 'Cancelo o rascunho apresentado.'
          : 'Seleciono este chamado para atendimento.';
    return this.repository.send(id, ownerId, requestId, label, command);
  }
}

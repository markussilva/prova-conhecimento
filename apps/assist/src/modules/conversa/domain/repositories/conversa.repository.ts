import type {
  Principal,
  Pagination,
  DecisionTrace,
  ConversationCommand,
} from '@nexo/shared';
import type {
  Conversation,
  ConversationSnapshot,
  Message,
  Completion,
  ConversationFilters,
} from '../entities/conversa.entity.js';
export abstract class ConversaRepository {
  abstract withAttendance<T>(
    id: string,
    principal: Principal,
    execute: (ownerId: string) => Promise<T>,
  ): Promise<T>;
  abstract create(ownerId: string): Promise<Conversation>;
  abstract list(
    principal: Principal,
    filters?: ConversationFilters,
  ): Promise<Conversation[]>;
  abstract sendHuman(
    id: string,
    principal: Principal,
    requestId: string,
    content: string,
  ): Promise<Message>;
  abstract read(
    id: string,
    principal: Principal,
    page?: Pagination,
  ): Promise<ConversationSnapshot>;
  abstract send(
    id: string,
    ownerId: string,
    requestId: string,
    content: string,
    command?: ConversationCommand,
  ): Promise<Message>;
  abstract transition(
    id: string,
    principal: Principal,
    action: 'handoff' | 'claim' | 'release' | 'close',
    summary?: string,
  ): Promise<Conversation>;
  abstract processingSnapshot(
    messageId: string,
  ): Promise<ConversationSnapshot | null>;
  abstract completeCommand(
    messageId: string,
    version: number,
    execute: () => Promise<Completion>,
  ): Promise<void>;
  abstract complete(
    messageId: string,
    version: number,
    content: string,
    trace: DecisionTrace,
    handoff: boolean,
    options?: Pick<Completion, 'context' | 'response'>,
  ): Promise<void>;
}

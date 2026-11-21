import type {
  Pagination,
  ConversationState,
  DecisionTrace,
  WorkflowContext,
  ResponsePart,
  ConversationCommand,
} from '@nexo/shared';
export interface Conversation {
  id: string;
  owner_id: string;
  state: ConversationState;
  analyst_id: string | null;
  message_count: number;
  version: number;
  summary: string | null;
  context?: WorkflowContext;
}
export interface Message {
  id: string;
  conversation_id: string;
  role: 'user' | 'assistant' | 'analyst';
  sender_id?: string | null;
  content: string;
  request_id: string | null;
  reply_to: string | null;
  trace: DecisionTrace | null;
  command?: ConversationCommand | null;
  response?: ResponsePart[];
}
export interface ConversationSnapshot {
  conversation: Conversation;
  messages: Message[];
  messagesPage?: { limit: number; nextBefore: string | null };
}

export interface Completion {
  content: string;
  trace: DecisionTrace;
  handoff: boolean;
  context?: WorkflowContext;
  response?: ResponsePart[];
}

export interface ConversationFilters extends Partial<Pagination> {
  state?: ConversationState;
  analystId?: string;
}

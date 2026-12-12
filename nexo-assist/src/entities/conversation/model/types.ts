export type ConversationState = 'agent' | 'waiting' | 'human' | 'closed';
export type AnalystTransition = 'claim' | 'release' | 'close';
export interface Conversation {
  id: string;
  state: ConversationState;
  message_count: number;
  created_at?: string;
  owner_id?: string;
  analyst_id?: string | null;
  summary?: string | null;
  context?: { pendingDraft?: { id: string } };
}
export interface TicketSummary {
  id: string;
  title: string;
  status: string;
  deadline: string;
}
export interface DraftPreview {
  id: string;
  payload: {
    title: string;
    description: string;
    type: string;
    category: string;
    affected: string;
    impact: {
      affectedScope: string;
      stopped: boolean;
      commitmentToday: boolean;
      workaround: boolean;
    };
  };
  priority: string;
  operation: string;
  target_id: string | null;
  expires_at: string;
}
export type ResponsePart =
  | { type: 'question'; field: string; options: string[] }
  | { type: 'ticket_list'; tickets: TicketSummary[] }
  | { type: 'ticket'; ticket: TicketSummary }
  | { type: 'draft'; draft: DraftPreview }
  | {
      type: 'articles';
      articles: { id: string; title: string; content: string }[];
    };
export interface Message {
  id: string;
  sender_id?: string | null;
  role: 'user' | 'assistant' | 'analyst';
  content: string;
  request_id: string | null;
  reply_to: string | null;
  created_at?: string;
  response?: ResponsePart[];
  trace?: {
    action: string;
    reason: string;
    model: string;
    ruleIds: string[];
    sourceIds: string[];
  } | null;
}
export interface ConversationSnapshot {
  conversation: Conversation;
  messages: Message[];
  messagesPage?: { nextBefore: string | null };
}
export type ConversationCommand =
  | { type: 'select_ticket'; ticketId: string }
  | { type: 'confirm_draft' | 'cancel_draft'; draftId: string };
export interface PendingWrite {
  conversationId: string;
  path: string;
  body: { requestId: string; content?: string; command?: ConversationCommand };
}

import type { TicketDraft, Priority } from '@nexo/shared';
export interface Ticket {
  id: string;
  owner_id: string;
  draft: TicketDraft;
  priority: Priority;
  status: 'open' | 'waiting' | 'resolved';
  version: number;
  created_at: Date;
  updated_at: Date;
  deadline: Date;
  resolved_at: Date | null;
}
export interface StoredDraft {
  id: string;
  owner_id: string;
  payload: TicketDraft;
  priority: Priority;
  target_id: string | null;
  target_version: number | null;
  operation: 'create' | 'update' | 'reopen';
  expires_at: Date;
  confirmed_ticket_id: string | null;
}

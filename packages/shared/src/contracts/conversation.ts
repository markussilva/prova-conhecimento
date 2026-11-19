import { z } from 'zod';
import { ticketDraftSchema, prioritySchema } from './ticket.js';
export const ticketFieldsSchema = ticketDraftSchema
  .omit({ problemKey: true, impact: true })
  .partial()
  .extend({ impact: ticketDraftSchema.shape.impact.partial().optional() });
export type TicketFields = z.infer<typeof ticketFieldsSchema>;
export const draftPreviewSchema = z.object({
  id: z.string().uuid(),
  payload: ticketDraftSchema,
  priority: prioritySchema,
  operation: z.enum(['create', 'update', 'reopen']),
  target_id: z.string().uuid().nullable(),
  expires_at: z.string().datetime(),
});
export type DraftPreview = z.infer<typeof draftPreviewSchema>;
export const conversationCommandSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('select_ticket'), ticketId: z.string().uuid() }),
  z.object({ type: z.literal('confirm_draft'), draftId: z.string().uuid() }),
  z.object({ type: z.literal('cancel_draft'), draftId: z.string().uuid() }),
]);
export type ConversationCommand = z.infer<typeof conversationCommandSchema>;
export interface WorkflowContext {
  intent?: 'create_ticket' | 'update_ticket';
  fields?: TicketFields;
  selectedTicketId?: string;
  pendingDraft?: DraftPreview;
}
export type ResponsePart =
  | { type: 'question'; field: string; options: string[] }
  | {
      type: 'ticket_list';
      tickets: {
        id: string;
        title: string;
        status: string;
        deadline: string;
      }[];
    }
  | { type: 'draft'; draft: DraftPreview }
  | {
      type: 'ticket';
      ticket: { id: string; title: string; status: string; deadline: string };
    }
  | {
      type: 'articles';
      articles: { id: string; title: string; content: string }[];
    };

export const paginationSchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(50),
  before: z.string().uuid().optional(),
});
export type Pagination = z.infer<typeof paginationSchema>;

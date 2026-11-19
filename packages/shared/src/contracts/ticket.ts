import { z } from 'zod';
export const categorySchema = z.enum([
  'Acesso',
  'Rede e VPN',
  'Hardware',
  'Software',
  'E-mail',
  'Outros',
]);
export const prioritySchema = z.enum(['critical', 'high', 'medium', 'low']);
export const impactSchema = z.object({
  affectedScope: z.enum(['person', 'team', 'company']),
  stopped: z.boolean(),
  commitmentToday: z.boolean(),
  workaround: z.boolean(),
});
export const ticketDraftSchema = z.object({
  title: z.string().trim().min(3).max(160),
  description: z.string().trim().min(10).max(5000),
  type: z.enum(['INC', 'REQ']),
  category: categorySchema,
  affected: z.string().trim().min(1).max(500),
  impact: impactSchema,
  problemKey: z.string().trim().min(3).max(160),
});
export type Impact = z.infer<typeof impactSchema>;
export type Priority = z.infer<typeof prioritySchema>;
export type TicketDraft = z.infer<typeof ticketDraftSchema>;
export interface Principal {
  sub: string;
  role: 'employee' | 'analyst';
  email: string;
  attendance?: z.infer<typeof attendanceScopeSchema>;
}
export interface DecisionTrace {
  intent: string;
  action: string;
  confidence: number;
  reason: string;
  ruleIds: string[];
  sourceIds: string[];
  promptVersion: string;
  model: string;
}

export const attendanceScopeSchema = z.object({
  conversationId: z.string().uuid(),
  analystId: z.string().uuid(),
  ticketId: z.string().uuid(),
});
export const ticketActionSchema = z.object({
  requestId: z.string().uuid(),
  expectedVersion: z.number().int().min(1),
  kind: z.enum(['comment', 'transfer', 'resolve']),
  note: z.string().trim().min(1).max(2000),
});
export type TicketAction = z.infer<typeof ticketActionSchema>;
export interface TicketActionResult {
  actionId: string;
  ticketId: string;
  status: string;
  version: number;
  deadline: string;
}

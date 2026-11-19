import { ticketDraftSchema, type TicketDraft } from '../contracts/ticket.js';
import type { TicketFields } from '../contracts/conversation.js';
const questions: Record<string, { text: string; options: string[] }> = {
  title: {
    text: 'Qual é o sistema ou equipamento afetado e o problema principal?',
    options: [],
  },
  description: {
    text: 'Descreva o que acontece e quando começou.',
    options: [],
  },
  type: {
    text: 'Algo parou de funcionar ou você está solicitando um acesso, equipamento ou software?',
    options: ['INC', 'REQ'],
  },
  category: {
    text: 'Em qual categoria o problema se encaixa?',
    options: [
      'Acesso',
      'Rede e VPN',
      'Hardware',
      'Software',
      'E-mail',
      'Outros',
    ],
  },
  affected: { text: 'Quem é afetado pelo problema?', options: [] },
  'impact.affectedScope': {
    text: 'Afeta uma pessoa, uma equipe ou a empresa?',
    options: ['person', 'team', 'company'],
  },
  'impact.stopped': {
    text: 'O problema impede o trabalho?',
    options: ['Sim', 'Não'],
  },
  'impact.commitmentToday': {
    text: 'Há algum compromisso em risco ainda hoje?',
    options: ['Sim', 'Não'],
  },
  'impact.workaround': {
    text: 'Existe uma alternativa para continuar trabalhando?',
    options: ['Sim', 'Não'],
  },
};
export function mergeTicketFields(
  current: TicketFields,
  patch: TicketFields,
): TicketFields {
  return {
    ...current,
    ...patch,
    impact: { ...current.impact, ...patch.impact },
  };
}
export function problemKey(title: string, category: string): string {
  return `${category}:${title}`
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 160);
}
export function nextTicketQuestion(
  fields: TicketFields,
): { field: string; text: string; options: string[] } | null {
  const parsed = ticketDraftSchema.omit({ problemKey: true }).safeParse(fields);
  if (parsed.success) return null;
  const field = parsed.error.issues[0]?.path.join('.') ?? 'description';
  const effective = field === 'impact' ? 'impact.affectedScope' : field;
  return {
    field: effective,
    ...(questions[effective] ?? questions.description!),
  };
}
export function buildTicketDraft(
  fields: TicketFields,
  existing?: TicketDraft,
): TicketDraft {
  const merged = mergeTicketFields(existing ?? {}, fields);
  const description =
    existing &&
    fields.description &&
    fields.description !== existing.description
      ? `${existing.description}\n\nComplemento: ${fields.description}`
      : merged.description;
  return ticketDraftSchema.parse({
    ...merged,
    description,
    problemKey:
      existing?.problemKey ??
      problemKey(merged.title ?? '', merged.category ?? ''),
  });
}

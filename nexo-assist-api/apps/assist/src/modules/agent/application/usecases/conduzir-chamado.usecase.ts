import { Inject, Injectable } from '@nestjs/common';
import {
  buildTicketDraft,
  problemKey,
  mergeTicketFields,
  nextTicketQuestion,
  ticketDraftSchema,
  type Principal,
  type TicketFields,
  type WorkflowContext,
  type ResponsePart,
} from '@nexo/shared';
import {
  ChamadosGateway,
  type TicketCard,
} from '../../domain/chamados.gateway.js';
export interface TicketStep {
  content: string;
  context: WorkflowContext;
  response: ResponsePart[];
  handoff: boolean;
  action: string;
}
const card = (t: TicketCard) => ({
  id: t.id,
  title: t.draft.title,
  status: t.status,
  deadline: t.deadline,
});
@Injectable()
export class ConduzirChamadoUseCase {
  constructor(
    @Inject(ChamadosGateway) private readonly chamados: ChamadosGateway,
  ) {}
  async execute(
    principal: Principal,
    context: WorkflowContext,
    intent: 'create_ticket' | 'update_ticket',
    patch: TicketFields,
    selection?: string,
  ): Promise<TicketStep> {
    const fields = mergeTicketFields(context.fields ?? {}, patch);
    const next: WorkflowContext = {
      intent,
      fields,
      ...(context.selectedTicketId
        ? { selectedTicketId: context.selectedTicketId }
        : {}),
    };
    if (
      fields.impact?.stopped &&
      fields.impact.affectedScope &&
      fields.impact.affectedScope !== 'person'
    )
      return {
        content:
          'Uma equipe ou a empresa está impedida de trabalhar. Encaminhei o caso crítico para um analista.',
        context: next,
        response: [],
        handoff: true,
        action: 'handoff',
      };
    const tickets = await this.chamados.tickets(principal);
    let target: TicketCard | undefined;
    const selectedId = selection ?? context.selectedTicketId;
    if (selectedId) {
      target = tickets.find((t) => t.id === selectedId);
      if (!target)
        return {
          content:
            'Este chamado não está disponível para sua sessão. Selecione um dos seus chamados.',
          context: { intent, fields },
          response: [{ type: 'ticket_list', tickets: tickets.map(card) }],
          handoff: false,
          action: 'select_ticket',
        };
      next.selectedTicketId = target.id;
    }
    // A model may suggest facts, but only a selection command can bind a target.
    if (intent === 'update_ticket' && !target)
      return {
        content: 'Qual dos seus chamados você deseja complementar?',
        context: next,
        response: [{ type: 'ticket_list', tickets: tickets.map(card) }],
        handoff: false,
        action: 'select_ticket',
      };
    const existing = target ? ticketDraftSchema.parse(target.draft) : undefined;
    if (intent === 'update_ticket' && target && !fields.description)
      return {
        content: 'Quais novas informações deseja acrescentar ao chamado?',
        context: next,
        response: [{ type: 'question', field: 'description', options: [] }],
        handoff: false,
        action: 'collect_ticket_fields',
      };
    const effective = mergeTicketFields(existing ?? {}, fields);
    if (
      effective.impact?.stopped &&
      effective.impact.affectedScope &&
      effective.impact.affectedScope !== 'person'
    ) {
      return {
        content:
          'Uma equipe ou a empresa está impedida de trabalhar. Encaminhei o caso crítico para um analista.',
        context: next,
        response: [],
        handoff: true,
        action: 'handoff',
      };
    }
    const question = nextTicketQuestion(effective);
    if (question)
      return {
        content: question.text,
        context: next,
        response: [
          {
            type: 'question',
            field: question.field,
            options: question.options,
          },
        ],
        handoff: false,
        action: 'collect_ticket_fields',
      };
    let payload;
    try {
      payload = buildTicketDraft(fields, existing);
    } catch {
      return {
        content:
          'A descrição completa excede o limite permitido. Resuma o complemento sem remover as informações anteriores.',
        context: next,
        response: [{ type: 'question', field: 'description', options: [] }],
        handoff: false,
        action: 'collect_ticket_fields',
      };
    }
    if (!target) {
      const same = tickets.filter(
        (t) =>
          t.draft.problemKey === payload.problemKey ||
          (t.draft.category &&
            problemKey(t.draft.title, t.draft.category) === payload.problemKey),
      );
      // Exact normalized keys are deterministic; ambiguous semantic matches are not auto-merged.
      if (same.length)
        return {
          content:
            'Encontrei chamados sobre esse problema. Selecione o chamado para atualizar ou reabrir.',
          context: next,
          response: [{ type: 'ticket_list', tickets: same.map(card) }],
          handoff: false,
          action: 'select_ticket',
        };
    }
    const draft = await this.chamados.prepare(principal, payload);
    next.pendingDraft = draft;
    return {
      content: `${target?.status === 'resolved' && draft.operation === 'create' ? 'O chamado está fora da janela de reabertura; será criado um novo chamado. ' : ''}Confira o rascunho antes de confirmar: ${draft.payload.title}. Prioridade: ${draft.priority}. Operação: ${draft.operation}.`,
      context: next,
      response: [{ type: 'draft', draft }],
      handoff: false,
      action: 'prepare_draft',
    };
  }
}

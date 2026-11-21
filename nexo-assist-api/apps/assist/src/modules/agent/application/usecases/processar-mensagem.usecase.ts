import { ConduzirChamadoUseCase } from './conduzir-chamado.usecase.js';
import { DraftConflictError } from '../../domain/chamados.gateway.js';
import { Inject, Injectable } from '@nestjs/common';
import { Interpreter, PROMPT_VERSION } from '@nexo/agent';
import {
  readEnvironment,
  type DecisionTrace,
  type Principal,
  type ResponsePart,
  type WorkflowContext,
} from '@nexo/shared';
import { ConversaRepository } from '../../../conversa/domain/repositories/conversa.repository.js';
import { ChamadosGateway } from '../../domain/chamados.gateway.js';
@Injectable()
export class ProcessarMensagemUseCase {
  constructor(
    @Inject(ConversaRepository)
    private readonly conversations: ConversaRepository,
    @Inject(Interpreter) private readonly interpreter: Interpreter,
    @Inject(ChamadosGateway) private readonly chamados: ChamadosGateway,
    @Inject(ConduzirChamadoUseCase)
    private readonly ticketFlow: ConduzirChamadoUseCase,
  ) {}
  async execute(messageId: string): Promise<void> {
    const snapshot = await this.conversations.processingSnapshot(messageId);
    if (!snapshot) return;
    const principal: Principal = {
      sub: snapshot.conversation.owner_id,
      role: 'employee',
      email: 'delegated@nexo.example',
    };
    const message = snapshot.messages.find((m) => m.id === messageId);
    const context = snapshot.conversation.context ?? {};
    if (message?.command) {
      const command = message.command;
      const baseTrace: DecisionTrace = {
        intent: command.type,
        action: command.type,
        confidence: 1,
        reason: 'Ação explícita do funcionário, vinculada à conversa.',
        ruleIds: ['RN-05', 'RN-08'],
        sourceIds: [],
        promptVersion: PROMPT_VERSION,
        model: 'none',
      };
      if (command.type === 'confirm_draft') {
        await this.conversations.completeCommand(
          messageId,
          snapshot.conversation.version,
          async () => {
            if (context.pendingDraft?.id !== command.draftId)
              return {
                content:
                  'Este rascunho não está mais ativo. Solicite um novo rascunho.',
                trace: baseTrace,
                handoff: false,
              };
            try {
              const ticket = await this.chamados.confirm(
                principal,
                command.draftId,
              );
              return {
                content: `Chamado ${ticket.id} confirmado.`,
                trace: { ...baseTrace, sourceIds: [ticket.id] },
                handoff: ticket.priority === 'critical',
                context: {},
                response: [
                  {
                    type: 'ticket',
                    ticket: {
                      id: ticket.id,
                      title: ticket.draft.title,
                      status: ticket.status,
                      deadline: ticket.deadline,
                    },
                  },
                ],
              };
            } catch (error) {
              if (!(error instanceof DraftConflictError)) throw error;
              const { pendingDraft: _discarded, ...rest } = context;
              void _discarded;
              return {
                content:
                  'O rascunho expirou ou o chamado foi alterado. Revise um novo rascunho antes de confirmar.',
                trace: { ...baseTrace, action: 'draft_conflict' },
                handoff: false,
                context: rest,
              };
            }
          },
        );
        return;
      }
      if (command.type === 'cancel_draft') {
        await this.conversations.complete(
          messageId,
          snapshot.conversation.version,
          'Rascunho cancelado. Nenhum chamado foi alterado.',
          baseTrace,
          false,
          { context: {} },
        );
        return;
      }
      const step = await this.ticketFlow.execute(
        principal,
        context,
        context.intent ?? 'update_ticket',
        {},
        command.ticketId,
      );
      await this.conversations.complete(
        messageId,
        snapshot.conversation.version,
        step.content,
        { ...baseTrace, action: step.action },
        step.handoff,
        { context: step.context, response: step.response },
      );
      return;
    }
    const interpretation = await this.interpreter.interpret(
      snapshot.messages.map((m) => ({ role: m.role, content: m.content })),
    );
    const env = readEnvironment();
    let handoff =
      interpretation.intent === 'handoff' ||
      interpretation.confidence < env.AGENT_CONFIDENCE_THRESHOLD;
    let content =
      'Sua conversa foi encaminhada para um analista. O assistente ficará pausado durante o atendimento.';
    let action = 'handoff';
    let reason = interpretation.reason;
    const sourceIds: string[] = [];
    let response: ResponsePart[] = [];
    let nextContext: WorkflowContext | undefined;
    if (!handoff) {
      if (interpretation.intent === 'out_of_scope') {
        content =
          'Este canal atende assuntos de TI. Para RH, financeiro ou facilities, procure a área responsável.';
        action = 'redirect';
      } else if (
        interpretation.intent === 'knowledge' &&
        interpretation.query.length >= 2
      ) {
        const articles = await this.chamados.articles(
          principal,
          interpretation.query,
        );
        if (articles.length) {
          content = articles
            .map((a) => `${a.title}\n${a.content}`)
            .join('\n\n');
          sourceIds.push(...articles.map((a) => a.id));
          action = 'search_knowledge';
          response = [{ type: 'articles', articles }];
        } else {
          reason +=
            ' Nenhum artigo encontrado; transferência por ausência de evidência.';
          content =
            'Não encontrei uma orientação segura na central de ajuda. Vou encaminhar para um analista.';
          handoff = true;
        }
      } else if (interpretation.intent === 'list_tickets') {
        const tickets = await this.chamados.tickets(principal);
        sourceIds.push(...tickets.map((t) => t.id));
        action = 'list_tickets';
        response = [
          {
            type: 'ticket_list',
            tickets: tickets.map((t) => ({
              id: t.id,
              title: t.draft.title,
              status: t.status,
              deadline: t.deadline,
            })),
          },
        ];
        const overdue = tickets.some(
          (t) =>
            t.status !== 'resolved' &&
            new Date(t.deadline).getTime() < Date.now(),
        );
        content = tickets.length
          ? tickets
              .map(
                (t) =>
                  `${t.id}: ${t.draft.title} — ${t.status}; prazo ${t.deadline}`,
              )
              .join('\n')
          : 'Você ainda não possui chamados.';
        if (overdue) {
          reason += ' SLA vencido; transferência obrigatória.';
          handoff = true;
          content +=
            '\nHá chamado vencido. Encaminhei a conversa para um analista.';
        }
      } else if (
        interpretation.intent === 'create_ticket' ||
        interpretation.intent === 'update_ticket' ||
        (context.intent && interpretation.intent === 'clarify')
      ) {
        const step = await this.ticketFlow.execute(
          principal,
          context,
          context.intent ??
            (interpretation.intent === 'update_ticket'
              ? 'update_ticket'
              : 'create_ticket'),
          interpretation.ticket ?? {},
        );
        content = step.content;
        action = step.action;
        handoff = step.handoff;
        nextContext = step.context;
        response = step.response;
      } else if (interpretation.intent === 'clarify') {
        content =
          'Pode informar o sistema ou equipamento afetado e o que acontece ao tentar usá-lo?';
        action = 'clarify';
      } else {
        reason +=
          ' Ferramenta conversacional de escrita indisponível; apoio humano necessário.';
        // Escrita conversacional será ligada ao rascunho confirmado na fase 2.
        content =
          'Preciso do apoio de um analista para concluir esta solicitação. Encaminhei a conversa.';
        handoff = true;
      }
    }
    const trace: DecisionTrace = {
      intent: interpretation.intent,
      action: handoff ? 'handoff' : action,
      confidence: interpretation.confidence,
      reason,
      ruleIds: handoff
        ? ['RN-07']
        : nextContext
          ? ['RN-05', 'RN-03', 'RN-06', 'RN-08']
          : ['RN-09', 'RN-08'],
      sourceIds,
      promptVersion: PROMPT_VERSION,
      model: env.LLM_MODE === 'disabled' ? 'disabled' : env.LLM_MODEL,
    };
    await this.conversations.complete(
      messageId,
      snapshot.conversation.version,
      content,
      trace,
      handoff,
      { context: nextContext, response },
    );
  }
}

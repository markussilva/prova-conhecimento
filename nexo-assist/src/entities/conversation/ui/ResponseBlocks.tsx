import type {
  ConversationCommand,
  DraftPreview,
  ResponsePart,
  TicketSummary,
} from '../model/types';
const priority: Record<string, string> = {
  critical: 'Crítica',
  high: 'Alta',
  medium: 'Média',
  low: 'Baixa',
};
const statuses: Record<string, string> = {
  open: 'Aberto',
  waiting: 'Aguardando atendimento',
  resolved: 'Resolvido',
};
function date(value: string) {
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime())
    ? 'Prazo não informado'
    : new Intl.DateTimeFormat('pt-BR', {
        dateStyle: 'short',
        timeStyle: 'short',
        timeZone: 'America/Cuiaba',
      }).format(parsed);
}
function TicketCard({ ticket }: { ticket: TicketSummary }) {
  return (
    <div className="ticket-preview">
      <div className="ticket-meta">
        <span>CHAMADO</span>
        <span>{statuses[ticket.status] ?? ticket.status}</span>
      </div>
      <h3>{ticket.title}</h3>
      <p>Prazo: {date(ticket.deadline)}</p>
      <span className="ticket-reference" title={ticket.id}>
        Referência {ticket.id.slice(0, 8)}
      </span>
    </div>
  );
}
function DraftCard({
  draft,
  active,
  onCommand,
}: {
  draft: DraftPreview;
  active: boolean;
  onCommand: (command: ConversationCommand) => void;
}) {
  return (
    <section className="draft-preview" aria-label="Rascunho de chamado">
      <div className="ticket-meta">
        <span>
          {draft.operation === 'create'
            ? 'NOVO CHAMADO'
            : draft.operation === 'update'
              ? 'ATUALIZAR CHAMADO'
              : 'REABRIR CHAMADO'}
        </span>
        <span>Rascunho</span>
      </div>
      <h3>{draft.payload.title}</h3>
      <p className="draft-description">{draft.payload.description}</p>
      <dl className="draft-data">
        <div>
          <dt>Tipo</dt>
          <dd>{draft.payload.type}</dd>
        </div>
        <div>
          <dt>Categoria</dt>
          <dd>{draft.payload.category}</dd>
        </div>
        <div>
          <dt>Prioridade</dt>
          <dd>{priority[draft.priority] ?? draft.priority}</dd>
        </div>
        <div>
          <dt>Afetados</dt>
          <dd>{draft.payload.affected}</dd>
        </div>
        <div>
          <dt>Impacto</dt>
          <dd>
            {draft.payload.impact.stopped
              ? 'Trabalho interrompido'
              : 'Trabalho não interrompido'}
          </dd>
        </div>
        <div>
          <dt>Alternativa</dt>
          <dd>
            {draft.payload.impact.workaround ? 'Disponível' : 'Não disponível'}
          </dd>
        </div>
        <div>
          <dt>Compromisso hoje</dt>
          <dd>{draft.payload.impact.commitmentToday ? 'Sim' : 'Não'}</dd>
        </div>
        <div>
          <dt>Abrangência</dt>
          <dd>
            {{ person: 'Uma pessoa', team: 'Equipe', company: 'Empresa' }[
              draft.payload.impact.affectedScope
            ] ?? draft.payload.impact.affectedScope}
          </dd>
        </div>
      </dl>
      {draft.target_id && (
        <p className="draft-validity">Chamado alvo: {draft.target_id}</p>
      )}
      <p className="draft-validity">Válido até {date(draft.expires_at)}</p>
      <div className="draft-actions">
        <button
          className="small-primary"
          disabled={!active}
          onClick={() =>
            onCommand({ type: 'confirm_draft', draftId: draft.id })
          }
        >
          Confirmar chamado
        </button>
        <button
          className="text-action"
          disabled={!active}
          onClick={() => onCommand({ type: 'cancel_draft', draftId: draft.id })}
        >
          Cancelar
        </button>
      </div>
      {!active && (
        <p className="draft-validity">
          Confira o estado atual da conversa antes de continuar.
        </p>
      )}
    </section>
  );
}
export function ResponseBlocks({
  parts,
  activeDraftId,
  canAct,
  onCommand,
  onOption,
}: {
  parts: ResponsePart[];
  activeDraftId?: string;
  canAct: boolean;
  onCommand: (command: ConversationCommand) => void;
  onOption: (value: string) => void;
}) {
  return (
    <div className="response-blocks">
      {parts.map((part, index) => {
        switch (part.type) {
          case 'question':
            return (
              <div
                className="quick-options"
                key={index}
                aria-label="Opções de resposta"
              >
                {part.options.map((option) => (
                  <button
                    key={option}
                    disabled={!canAct}
                    onClick={() => onOption(option)}
                  >
                    {option}
                  </button>
                ))}
              </div>
            );
          case 'draft':
            return (
              <DraftCard
                key={part.draft.id}
                draft={part.draft}
                active={canAct && part.draft.id === activeDraftId}
                onCommand={onCommand}
              />
            );
          case 'ticket':
            return <TicketCard key={part.ticket.id} ticket={part.ticket} />;
          case 'ticket_list':
            return (
              <div
                className="ticket-selection"
                key={index}
                aria-label="Escolher chamado"
              >
                {part.tickets.map((ticket) => (
                  <button
                    key={ticket.id}
                    disabled={!canAct}
                    onClick={() =>
                      onCommand({ type: 'select_ticket', ticketId: ticket.id })
                    }
                  >
                    <span>
                      <strong>{ticket.title}</strong>
                      <small>
                        {statuses[ticket.status] ?? ticket.status} ·{' '}
                        {date(ticket.deadline)}
                      </small>
                    </span>
                    <span className="select-circle" aria-hidden="true" />
                  </button>
                ))}
              </div>
            );
          case 'articles':
            return (
              <div className="article-list" key={index}>
                {part.articles.map((article) => (
                  <details key={article.id}>
                    <summary>{article.title}</summary>
                    <p>{article.content}</p>
                  </details>
                ))}
              </div>
            );
        }
      })}
    </div>
  );
}

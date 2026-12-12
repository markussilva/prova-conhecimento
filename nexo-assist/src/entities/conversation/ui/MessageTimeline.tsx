import type {
  ConversationCommand,
  ConversationSnapshot,
  Message,
} from '../model/types';
import { ResponseBlocks } from './ResponseBlocks';
import { Icon } from '@/shared/ui/Icon';
const actionLabels: Record<string, string> = {
  search_knowledge: 'Buscou na central de ajuda',
  list_tickets: 'Consultou seus chamados',
  prepare_draft: 'Preparou um rascunho',
  confirm_draft: 'Confirmou o rascunho',
  cancel_draft: 'Cancelou o rascunho',
  handoff: 'Encaminhou o atendimento',
  create_ticket: 'Preparou seu chamado',
  update_ticket: 'Consultou o chamado',
  collect_fields: 'Solicitou mais informações',
  draft_ready: 'Preparou o rascunho',
};
export function MessageTimeline({
  messages,
  snapshot,
  locked,
  onCommand,
  onOption,
  audience = 'employee',
}: {
  messages: Message[];
  snapshot: ConversationSnapshot;
  locked: boolean;
  onCommand: (command: ConversationCommand) => void;
  onOption: (value: string) => void;
  audience?: 'employee' | 'analyst';
}) {
  const lastAssistant = messages
    .filter((message) => message.role === 'assistant')
    .at(-1)?.id;
  return (
    <div
      className="message-timeline"
      role="log"
      aria-label="Histórico do atendimento"
      aria-live="polite"
      aria-relevant="additions text"
    >
      {messages.map((message) => (
        <article
          className={`chat-message chat-message--${message.role}`}
          key={message.id}
        >
          <div className="message-byline">
            {message.role !== 'user' && (
              <span
                className={`message-avatar ${message.role === 'analyst' ? 'message-avatar--human' : ''}`}
              >
                <Icon
                  name={message.role === 'analyst' ? 'user' : 'message'}
                  width="16"
                  height="16"
                />
              </span>
            )}
            <strong>
              {message.role === 'user'
                ? audience === 'analyst'
                  ? 'Funcionário'
                  : 'Você'
                : message.role === 'analyst'
                  ? 'Analista de TI'
                  : 'Nexo Assist'}
            </strong>
            {message.trace && (
              <span className="message-action">
                <Icon name="check" width="12" height="12" />
                {actionLabels[message.trace.action] ??
                  'Respondeu à sua mensagem'}
              </span>
            )}
          </div>
          <div className="message-bubble">
            <p>{message.content}</p>
          </div>
          {message.role === 'assistant' && (
            <ResponseBlocks
              parts={message.response ?? []}
              activeDraftId={snapshot.conversation.context?.pendingDraft?.id}
              canAct={
                !locked &&
                snapshot.conversation.state === 'agent' &&
                message.id === lastAssistant
              }
              onCommand={onCommand}
              onOption={onOption}
            />
          )}
          {message.trace && (
            <details className="decision-details">
              <summary>Sobre esta resposta</summary>
              <p>{message.trace.reason}</p>
              <dl>
                <div>
                  <dt>Regras aplicadas</dt>
                  <dd>{message.trace.ruleIds.join(', ') || 'Não informado'}</dd>
                </div>
                <div>
                  <dt>Fontes consultadas</dt>
                  <dd>
                    {message.trace.sourceIds.join(', ') ||
                      'Nenhuma fonte externa'}
                  </dd>
                </div>
                <div>
                  <dt>Modelo</dt>
                  <dd>
                    {message.trace.model === 'disabled'
                      ? 'Atendimento sem modelo de IA'
                      : message.trace.model === 'none'
                        ? 'Ação direta, sem modelo de IA'
                        : message.trace.model}
                  </dd>
                </div>
              </dl>
            </details>
          )}
        </article>
      ))}
    </div>
  );
}

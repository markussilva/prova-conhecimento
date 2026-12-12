import { useEffect, useRef } from 'react';
import {
  useAnalystConsole,
  AttendanceActions,
} from '@/features/analyst-console';
import type { ConversationState } from '@/entities/conversation';
import { MessageTimeline } from '@/entities/conversation/ui/MessageTimeline';

const states: Record<ConversationState, string> = {
  waiting: 'Aguardando analista',
  human: 'Em atendimento humano',
  agent: 'Com o assistente',
  closed: 'Encerrada',
};
const ignore = () => undefined;
export function AnalystConsolePage({
  token,
  analystId,
  onSignOut,
  onLockChange,
}: {
  token: string;
  analystId: string;
  onSignOut: () => void;
  onLockChange?: (locked: boolean) => void;
}) {
  const console = useAnalystConsole(token, analystId);
  const heading = useRef<HTMLHeadingElement>(null);
  const detailHeading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus();
  }, []);
  useEffect(() => {
    if (console.selected) detailHeading.current?.focus();
  }, [console.selected]);
  const expired =
    console.listError?.unauthorized ||
    console.detailError?.unauthorized ||
    console.actionError?.unauthorized;
  useEffect(() => {
    onLockChange?.(console.locked);
  }, [onLockChange, console.locked]);
  useEffect(() => () => onLockChange?.(false), [onLockChange]);
  return (
    <main
      id="attendance-content"
      className="console-page"
      aria-labelledby="console-title"
    >
      <div className="console-heading">
        <div>
          <span className="eyebrow">SUPORTE DE TI</span>
          <h1 id="console-title" ref={heading} tabIndex={-1}>
            Console do analista
          </h1>
          <p>Consulte a fila e o contexto de cada conversa.</p>
        </div>
        <button
          type="button"
          className="small-primary"
          disabled={console.listLoading || console.locked || !!expired}
          onClick={console.refresh}
        >
          Atualizar fila
        </button>
      </div>
      {expired ? (
        <div role="alert" className="form-error">
          Sua sessão expirou. Entre novamente para continuar.{' '}
          <button type="button" onClick={onSignOut}>
            Voltar ao acesso
          </button>
        </div>
      ) : (
        <>
          <div className="console-filters">
            <label>
              Estado
              <select
                value={console.filters.state}
                disabled={console.locked}
                onChange={(event) =>
                  console.changeFilters({
                    ...console.filters,
                    state: event.target.value as ConversationState | '',
                  })
                }
              >
                <option value="">Todos os estados</option>
                {Object.entries(states).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Analista
              <select
                value={console.filters.assignment}
                disabled={console.locked}
                onChange={(event) =>
                  console.changeFilters({
                    ...console.filters,
                    assignment: event.target.value as 'all' | 'mine',
                  })
                }
              >
                <option value="all">Todos os analistas</option>
                <option value="mine">Atribuídas a mim</option>
              </select>
            </label>
            <span className="console-update-note">
              Atualização manual nesta etapa
            </span>
          </div>
          <div className="console-grid">
            <section
              className="console-queue"
              aria-labelledby="queue-title"
              aria-busy={console.listLoading}
            >
              <h2 id="queue-title">Conversas</h2>
              {console.listLoading && (
                <p role="status">Carregando conversas…</p>
              )}
              {console.listError && (
                <div role="alert">
                  <p>{console.listError.message}</p>
                  <button
                    type="button"
                    disabled={console.listLoading || console.locked}
                    onClick={console.retryList}
                  >
                    Tentar carregar a fila novamente
                  </button>
                </div>
              )}
              {!console.listLoading &&
                !console.listError &&
                !console.conversations.length && (
                  <p>Nenhuma conversa encontrada para estes filtros.</p>
                )}
              <ul className="console-conversations">
                {console.conversations.map((item) => (
                  <li key={item.id}>
                    <button
                      type="button"
                      className={`console-conversation ${console.selected === item.id ? 'console-conversation--selected' : ''}`}
                      aria-pressed={console.selected === item.id}
                      disabled={console.locked}
                      onClick={() => console.select(item.id)}
                    >
                      <span
                        className={`conversation-state conversation-state--${item.state}`}
                      >
                        {states[item.state]}
                      </span>
                      <strong>
                        {item.summary?.trim() || 'Resumo ainda não disponível'}
                      </strong>
                      <span>
                        {item.analyst_id
                          ? item.analyst_id === analystId
                            ? 'Atribuída a você'
                            : 'Atribuída a outro analista'
                          : 'Sem analista atribuído'}
                      </span>
                      <small>
                        Referência {item.id.slice(0, 8)} · {item.message_count}{' '}
                        mensagens do funcionário
                      </small>
                    </button>
                  </li>
                ))}
              </ul>
              {console.hasMore && (
                <button
                  type="button"
                  className="text-action"
                  disabled={console.listLoading || console.locked}
                  onClick={console.loadMore}
                >
                  Carregar mais conversas
                </button>
              )}
            </section>
            <section
              className="console-detail"
              aria-labelledby="detail-title"
              aria-busy={console.detailLoading}
            >
              <h2 id="detail-title" ref={detailHeading} tabIndex={-1}>
                Contexto da conversa
              </h2>
              {!console.selected && (
                <div className="console-placeholder">
                  <h3>Selecione uma conversa</h3>
                  <p>O resumo e o histórico aparecerão aqui.</p>
                </div>
              )}
              {console.detailLoading && (
                <p role="status">Carregando histórico…</p>
              )}
              {console.detailError && (
                <div role="alert">
                  <p>{console.detailError.message}</p>
                  <button
                    type="button"
                    disabled={console.detailLoading || console.locked}
                    onClick={console.retryDetail}
                  >
                    Tentar carregar o histórico novamente
                  </button>
                </div>
              )}
              {console.snapshot && (
                <>
                  <div className="console-context">
                    <span
                      className={`conversation-state conversation-state--${console.snapshot.conversation.state}`}
                    >
                      {states[console.snapshot.conversation.state]}
                    </span>
                    <p>
                      {console.snapshot.conversation.summary ||
                        'Resumo ainda não disponível.'}
                    </p>
                    <button
                      type="button"
                      className="text-action"
                      disabled={console.detailLoading || console.locked}
                      onClick={console.refreshDetail}
                    >
                      Atualizar histórico
                    </button>
                  </div>
                  <AttendanceActions key={console.selected} console={console} />
                  {console.snapshot.messagesPage?.nextBefore && (
                    <button
                      type="button"
                      className="text-action"
                      disabled={console.detailLoading || console.locked}
                      onClick={console.loadOlder}
                    >
                      Carregar mensagens anteriores
                    </button>
                  )}
                  {console.snapshot.messages.length ? (
                    <MessageTimeline
                      messages={console.snapshot.messages}
                      snapshot={console.snapshot}
                      locked
                      audience="analyst"
                      onCommand={ignore}
                      onOption={ignore}
                    />
                  ) : (
                    <p>Esta conversa ainda não tem mensagens.</p>
                  )}
                </>
              )}
            </section>
          </div>
        </>
      )}
    </main>
  );
}

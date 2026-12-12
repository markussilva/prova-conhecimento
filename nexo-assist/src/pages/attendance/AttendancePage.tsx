import { useEffect, useRef, type FormEvent, type KeyboardEvent } from 'react';
import type { ConversationController } from '@/features/conversation';
import { MessageTimeline } from '@/entities/conversation/ui/MessageTimeline';
import { Icon } from '@/shared/ui/Icon';
const stateLabels = {
  agent: 'Com o Nexo',
  waiting: 'Aguardando analista',
  human: 'Com um analista',
  closed: 'Atendimento encerrado',
};
const suggestions = [
  {
    icon: 'message' as const,
    title: 'Resolver um problema',
    text: 'Conte o que não está funcionando.',
    prompt: 'Preciso de ajuda: não consigo conectar à VPN no meu notebook.',
  },
  {
    icon: 'ticket' as const,
    title: 'Consultar meus chamados',
    text: 'Veja como está o seu atendimento.',
    prompt: 'Quero consultar o status dos meus chamados.',
  },
  {
    icon: 'headset' as const,
    title: 'Falar com um analista',
    text: 'Peça ajuda para a equipe de TI.',
    prompt: 'Quero falar com um analista de TI.',
  },
];
export function AttendancePage({
  chat,
  name,
  onSignOut,
}: {
  chat: ConversationController;
  name?: string;
  onSignOut: () => void;
}) {
  const input = useRef<HTMLTextAreaElement>(null);
  const content = useRef<HTMLElement>(null);
  const bottom = useRef<HTMLDivElement>(null);
  const previousLastId = useRef<string | undefined>(undefined);
  const lastId = chat.messages.at(-1)?.id;
  useEffect(() => {
    content.current?.focus();
  }, []);
  useEffect(() => {
    if (!lastId || lastId === previousLastId.current) return;
    previousLastId.current = lastId;
    bottom.current?.scrollIntoView({ block: 'end' });
  }, [lastId]);
  const state = chat.snapshot?.conversation.state ?? 'agent';
  const count = chat.snapshot?.conversation.message_count ?? 0;
  const locked =
    chat.busy || chat.uncertain || Boolean(chat.awaiting) || chat.unauthorized;
  const canWrite =
    !locked &&
    state !== 'closed' &&
    count < 30 &&
    (!chat.selected || Boolean(chat.snapshot));
  const firstname = name?.split(/\s+/)[0];
  function suggest(value: string) {
    chat.setInput(value);
    input.current?.focus();
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (canWrite) void chat.send();
  }
  function keyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (
      event.key === 'Enter' &&
      !event.shiftKey &&
      !event.nativeEvent.isComposing
    ) {
      event.preventDefault();
      event.currentTarget.form?.requestSubmit();
    }
  }
  return (
    <main
      className={`attendance-main ${chat.selected ? 'attendance-main--conversation' : ''}`}
      id="attendance-content"
      ref={content}
      tabIndex={-1}
    >
      <div className="attendance-toolbar">
        <div className="attendance-label">
          <span className="section-icon">
            <Icon name="message" width="17" height="17" />
          </span>
          <div>
            <h1>Atendimento</h1>
            <p>
              {chat.selected ? stateLabels[state] : 'Seu ponto de apoio em TI'}
            </p>
          </div>
        </div>
        <div className="attendance-actions">
          <details className="conversation-history">
            <summary
              onClick={(event) => {
                if (!event.currentTarget.parentElement?.hasAttribute('open'))
                  void chat.refreshHistory();
              }}
            >
              <Icon name="history" width="16" height="16" />
              Conversas anteriores
            </summary>
            <div className="history-dropdown">
              <div className="history-heading">
                <strong>Suas conversas</strong>
                <button
                  type="button"
                  className="text-action"
                  onClick={() => void chat.refreshHistory()}
                  disabled={chat.historyLoading}
                >
                  Atualizar
                </button>
              </div>
              {chat.historyError && <p role="alert">{chat.historyError}</p>}
              {!chat.history.length &&
                !chat.historyLoading &&
                !chat.historyError && <p>Suas conversas aparecerão aqui.</p>}
              {chat.historyLoading && (
                <p role="status">Carregando conversas…</p>
              )}
              {chat.history.map((conversation) => (
                <button
                  className="history-entry"
                  key={conversation.id}
                  disabled={chat.busy || chat.uncertain}
                  aria-pressed={chat.selected === conversation.id}
                  onClick={(event) => {
                    chat.choose(conversation.id);
                    event.currentTarget
                      .closest('details')
                      ?.removeAttribute('open');
                  }}
                >
                  <span>Conversa {conversation.id.slice(0, 8)}</span>
                  <small>{stateLabels[conversation.state]}</small>
                </button>
              ))}
              {chat.historyMore && (
                <button
                  type="button"
                  className="text-action"
                  disabled={chat.historyLoading}
                  onClick={() =>
                    void chat.refreshHistory(chat.history.at(-1)?.id)
                  }
                >
                  Carregar mais conversas
                </button>
              )}
            </div>
          </details>
          <button
            className="new-conversation"
            type="button"
            onClick={() => chat.choose(null)}
            disabled={chat.busy || chat.uncertain}
          >
            <Icon name="plus" width="16" height="16" />
            Nova conversa
          </button>
        </div>
      </div>
      <div className="chat-workspace">
        {!chat.selected ? (
          <section className="chat-welcome" aria-labelledby="welcome-title">
            <div className="welcome-symbol">
              <Icon name="message" width="27" height="27" />
              <span aria-hidden="true" />
            </div>
            <span className="eyebrow">TECNOLOGIA A FAVOR DE PESSOAS</span>
            <h2 id="welcome-title">
              {firstname ? `Olá, ${firstname}.` : 'Olá.'}
              <br />
              Como posso <em>ajudar?</em>
            </h2>
            <p>
              Um problema, uma dúvida ou um chamado.
              <br />
              Vamos encontrar o próximo passo juntos.
            </p>
            <div className="suggestion-grid">
              {suggestions.map((suggestion) => (
                <button
                  type="button"
                  className="suggestion-card"
                  key={suggestion.title}
                  onClick={() => suggest(suggestion.prompt)}
                >
                  <span className="suggestion-icon">
                    <Icon name={suggestion.icon} />
                  </span>
                  <strong>{suggestion.title}</strong>
                  <span>{suggestion.text}</span>
                </button>
              ))}
            </div>
            <div className="welcome-footnote">
              <Icon name="shield" width="15" height="15" />
              <span>
                Seu contexto fica na conversa. Você não precisa começar do zero.
              </span>
            </div>
          </section>
        ) : (
          <section className="conversation-content" aria-label="Conversa atual">
            {!chat.snapshot && !chat.readError && (
              <p className="conversation-loading" role="status">
                <span className="profile-loader" />
                Carregando seu atendimento…
              </p>
            )}
            {chat.hasOlder && (
              <button
                className="older-messages"
                type="button"
                disabled={chat.olderLoading}
                onClick={() => void chat.loadOlder()}
              >
                {chat.olderLoading ? 'Carregando…' : 'Ver mensagens anteriores'}
              </button>
            )}
            {chat.snapshot && (
              <MessageTimeline
                messages={chat.messages}
                snapshot={chat.snapshot}
                locked={locked || count >= 30}
                onCommand={(command) => void chat.send({ command })}
                onOption={(value) => void chat.send({ content: value })}
              />
            )}
            {chat.awaiting && !chat.readError && (
              <p className="processing-note" role="status">
                <span className="profile-loader" />
                Sua mensagem foi recebida. Preparando uma resposta…
              </p>
            )}
            <div ref={bottom} />
          </section>
        )}
        {chat.readError && (
          <div className="chat-notice chat-notice--error" role="alert">
            <p>{chat.readError}</p>
            {!chat.unauthorized && (
              <button className="text-action" onClick={chat.refresh}>
                Atualizar conversa
              </button>
            )}
          </div>
        )}
        {chat.writeError && (
          <div className="chat-notice chat-notice--error" role="alert">
            <p>
              {chat.writeError}
              {chat.uncertain
                ? ' O envio ainda não foi confirmado. Repetir preserva a mesma mensagem.'
                : ''}
            </p>
            {chat.uncertain && !chat.unauthorized && (
              <button
                className="text-action"
                disabled={chat.busy}
                onClick={() => void chat.retrySend()}
              >
                {chat.busy ? 'Confirmando envio…' : 'Tentar enviar novamente'}
              </button>
            )}
          </div>
        )}
        {chat.unauthorized && (
          <div className="chat-notice" role="alert">
            <p>Entre novamente para retomar seu atendimento.</p>
            <button className="small-primary" onClick={onSignOut}>
              Voltar ao login
            </button>
          </div>
        )}
        {chat.selected && (state === 'waiting' || state === 'human') && (
          <div className="chat-notice chat-notice--human" role="status">
            <Icon name="headset" />
            <div>
              <strong>
                {state === 'waiting'
                  ? 'A equipe de TI recebeu seu pedido.'
                  : 'Você está com um analista de TI.'}
              </strong>
              <p>
                Você pode enviar mais informações por aqui. O assistente
                automático está pausado.
              </p>
            </div>
          </div>
        )}
        {state === 'closed' && (
          <div className="chat-notice" role="status">
            <p>
              Este atendimento foi encerrado. O histórico continua disponível.
            </p>
            <button className="text-action" onClick={() => chat.choose(null)}>
              Começar outra conversa
            </button>
          </div>
        )}
        {count >= 30 && state !== 'closed' && (
          <div className="chat-notice" role="status">
            <p>
              Você chegou ao limite de 30 mensagens. Abra uma nova conversa para
              continuar.
            </p>
          </div>
        )}
        <div className="composer-area">
          <form
            className={`chat-composer ${!canWrite ? 'chat-composer--disabled' : ''}`}
            onSubmit={submit}
          >
            <label className="sr-only" htmlFor="chat-message">
              Sua mensagem para o atendimento
            </label>
            <textarea
              id="chat-message"
              ref={input}
              rows={2}
              maxLength={4000}
              value={chat.input}
              onChange={(event) => chat.setInput(event.target.value)}
              onKeyDown={keyDown}
              disabled={!canWrite}
              placeholder={
                state === 'closed'
                  ? 'Este atendimento foi encerrado'
                  : state === 'agent'
                    ? 'Conte o que está acontecendo…'
                    : 'Escreva para a equipe de TI…'
              }
              aria-describedby="composer-help"
            />
            <div className="composer-controls">
              <span>
                <Icon name="lock" width="13" height="13" />
                Conversa vinculada à sua conta
              </span>
              <button type="submit" disabled={!canWrite || !chat.input.trim()}>
                {chat.busy ? (
                  <>
                    <span className="spinner" />
                    Enviando…
                  </>
                ) : (
                  'Enviar mensagem'
                )}
              </button>
            </div>
          </form>
          <div className="composer-footer" id="composer-help">
            <span>
              Enter para enviar <span aria-hidden="true">·</span> Shift + Enter
              para nova linha
            </span>
            <span>
              {chat.selected
                ? `${count}/30 mensagens`
                : 'Um passo de cada vez.'}
            </span>
          </div>
          {chat.selected && state === 'agent' && (
            <button
              className="handoff-link"
              type="button"
              onClick={() => void chat.handoff()}
              disabled={chat.busy || chat.uncertain || chat.unauthorized}
            >
              <Icon name="headset" width="14" height="14" />
              Prefiro falar com um analista
            </button>
          )}
        </div>
      </div>
    </main>
  );
}

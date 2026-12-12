import { useEffect, useRef, useState, type FormEvent } from 'react';
import type { useAnalystConsole } from '../model/use-analyst-console';
type Controller = ReturnType<typeof useAnalystConsole>;

export function AttendanceActions({ console }: { console: Controller }) {
  const [confirmation, setConfirmation] = useState<'release' | 'close' | null>(
    null,
  );
  const composer = useRef<HTMLTextAreaElement>(null);
  const feedback = useRef<HTMLParagraphElement>(null);
  const confirmationBox = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (console.busy) return;
    if (console.actionError || (console.notice && !console.canReply))
      feedback.current?.focus();
    else if (console.canReply) composer.current?.focus();
  }, [console.busy, console.canReply, console.actionError, console.notice]);
  useEffect(() => {
    if (confirmation) confirmationBox.current?.focus();
  }, [confirmation]);
  const blocked =
    console.locked || console.detailLoading || !!console.detailError;
  const validConfirmation =
    confirmation === 'release'
      ? console.canRelease
      : confirmation === 'close' && console.canClose;
  async function confirm(event: FormEvent) {
    event.preventDefault();
    if (!confirmation || !validConfirmation || blocked) return;
    const action = confirmation;
    setConfirmation(null);
    await console.transition(action);
  }
  return (
    <section
      className="analyst-attendance-actions"
      aria-label="Ações do atendimento"
    >
      {console.notice && (
        <p
          role="status"
          className="attendance-notice"
          tabIndex={-1}
          ref={console.actionError ? undefined : feedback}
        >
          {console.notice}
        </p>
      )}
      {console.actionError && (
        <p role="alert" className="form-error" tabIndex={-1} ref={feedback}>
          {console.actionError.message}
        </p>
      )}
      {console.busy && <p role="status">Confirmando operação…</p>}
      {console.uncertain ? (
        <div className="attendance-pending">
          <p>
            O resultado da operação ainda não foi confirmado. Confira antes de
            continuar. A troca de conversa fica bloqueada durante essa
            verificação.
          </p>
          <button
            type="button"
            className="small-primary"
            disabled={console.busy}
            onClick={console.verifyPending}
          >
            Verificar resultado
          </button>
          {console.uncertain.kind === 'reply' && (
            <>
              <p className="attendance-pending-content">
                Resposta pendente: {console.uncertain.body.content}
              </p>
              <button
                type="button"
                className="text-action"
                disabled={console.busy}
                onClick={console.retryReply}
              >
                Tentar enviar a mesma resposta
              </button>
              <button
                type="button"
                className="text-action"
                disabled={console.busy}
                onClick={console.stopRetry}
              >
                Parar de tentar este envio
              </button>
              <p>
                Parar a tentativa não desfaz uma mensagem já recebida pelo
                servidor.
              </p>
            </>
          )}
        </div>
      ) : (
        <>
          <div className="attendance-action-buttons">
            {console.canClaim && (
              <button
                type="button"
                className="small-primary"
                disabled={blocked}
                onClick={() => console.transition('claim')}
              >
                Assumir atendimento
              </button>
            )}
            {console.canRelease && (
              <button
                type="button"
                className="text-action"
                disabled={blocked}
                onClick={() => setConfirmation('release')}
              >
                Devolver ao assistente
              </button>
            )}
            {console.canClose && (
              <button
                type="button"
                className="text-action"
                disabled={blocked}
                onClick={() => setConfirmation('close')}
              >
                Encerrar conversa
              </button>
            )}
          </div>
          {confirmation && validConfirmation && (
            <form
              className="attendance-confirmation"
              tabIndex={-1}
              ref={confirmationBox}
              onSubmit={confirm}
              aria-label={
                confirmation === 'release'
                  ? 'Confirmar devolução'
                  : 'Confirmar encerramento'
              }
            >
              <p>
                {confirmation === 'release'
                  ? 'Devolver esta conversa ao assistente? Você deixará de ser o analista atribuído. O assistente poderá responder às próximas mensagens.'
                  : 'Encerrar esta conversa? O histórico será preservado e novas mensagens ficarão bloqueadas. Isso não resolve os chamados vinculados.'}
              </p>
              {console.input.trim() && (
                <p>
                  Há uma resposta não enviada. Cancele para enviá-la antes de
                  continuar.
                </p>
              )}
              <button
                type="submit"
                className="small-primary"
                disabled={blocked}
              >
                {confirmation === 'release'
                  ? 'Confirmar devolução'
                  : 'Confirmar encerramento'}
              </button>
              <button
                type="button"
                className="text-action"
                onClick={() => setConfirmation(null)}
                disabled={console.busy}
              >
                Cancelar
              </button>
            </form>
          )}
          {console.canReply && (
            <form
              className="analyst-composer"
              aria-label="Responder como analista"
              onSubmit={(event) => {
                event.preventDefault();
                void console.sendReply();
              }}
            >
              <label htmlFor="analyst-reply">Resposta ao funcionário</label>
              <textarea
                id="analyst-reply"
                ref={composer}
                value={console.input}
                maxLength={4000}
                rows={4}
                disabled={blocked || !!confirmation}
                onChange={(event) => console.setInput(event.target.value)}
                placeholder="Escreva sua resposta…"
                aria-describedby="analyst-reply-help"
              />
              <div className="analyst-composer-footer">
                <p id="analyst-reply-help">
                  Somente o analista atribuído pode responder.{' '}
                  {console.input.length}/4000
                </p>
                <button
                  type="submit"
                  className="small-primary"
                  disabled={
                    blocked ||
                    !!confirmation ||
                    !console.input.trim() ||
                    console.input.length > 4000
                  }
                >
                  Enviar resposta
                </button>
              </div>
            </form>
          )}
          {!console.canClaim && !console.canReply && (
            <p>
              {console.snapshot?.conversation.state === 'closed'
                ? 'Conversa encerrada. O histórico permanece disponível.'
                : console.snapshot?.conversation.state === 'agent'
                  ? 'O assistente está responsável por esta conversa.'
                  : 'Esta conversa está atribuída a outro analista. O histórico está disponível para consulta.'}
            </p>
          )}
        </>
      )}
    </section>
  );
}

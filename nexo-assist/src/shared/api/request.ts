import { assistApiUrl } from '@/shared/config/environment';
const messages: Record<string, string> = {
  MESSAGE_PROCESSING:
    'Sua mensagem anterior ainda está sendo processada. Aguarde ou fale com um analista.',
  MESSAGE_LIMIT:
    'Você chegou ao limite de mensagens deste atendimento. Abra uma nova conversa para continuar.',
  AGENT_PAUSED:
    'Esta conversa está com o atendimento humano. Atualize a conversa para continuar.',
  DRAFT_NOT_ACTIVE:
    'Esse rascunho não está mais ativo. Confira a resposta mais recente.',
  IDEMPOTENCY_CONFLICT:
    'Este envio está em conflito. Atualize a conversa antes de continuar.',
  INVALID_TRANSITION:
    'O atendimento mudou de estado. Atualize a conversa para continuar.',
};
export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status = 0,
  ) {
    super(message);
  }
  get uncertain() {
    return this.status === 0 || this.status >= 500;
  }
}
export async function requestJson(
  path: string,
  token: string,
  options: {
    method?: 'GET' | 'POST';
    body?: unknown;
    signal?: AbortSignal;
  } = {},
): Promise<unknown> {
  const controller = new AbortController();
  const abort = () => controller.abort();
  if (options.signal?.aborted) controller.abort();
  options.signal?.addEventListener('abort', abort, { once: true });
  const timer = window.setTimeout(() => controller.abort('timeout'), 10000);
  try {
    let response: Response;
    try {
      response = await fetch(`${assistApiUrl}${path}`, {
        method: options.method ?? 'GET',
        headers: {
          Authorization: `Bearer ${token}`,
          ...(options.body !== undefined
            ? { 'Content-Type': 'application/json' }
            : {}),
        },
        ...(options.body !== undefined
          ? { body: JSON.stringify(options.body) }
          : {}),
        signal: controller.signal,
        cache: 'no-store',
      });
    } catch (cause) {
      if (options.signal?.aborted) throw cause;
      throw new ApiError(
        controller.signal.reason === 'timeout'
          ? 'A conexão demorou mais que o esperado.'
          : 'Não foi possível conectar ao atendimento. Confira sua conexão.',
      );
    }
    if (!response.ok) {
      let code = '';
      try {
        const error = await response.json();
        if (typeof error?.message === 'string') code = error.message;
      } catch {
        /* Error bodies are optional. */
      }
      throw new ApiError(
        response.status === 401
          ? 'Sua sessão expirou. Entre novamente para continuar.'
          : response.status === 403
            ? 'Você não tem permissão para esta ação.'
            : response.status === 404
              ? 'Esta conversa não está disponível para sua conta.'
              : (messages[code] ??
                'Não foi possível concluir a operação. Tente novamente.'),
        response.status,
      );
    }
    try {
      return await response.json();
    } catch {
      throw new ApiError(
        'Não foi possível confirmar a resposta do atendimento.',
      );
    }
  } finally {
    window.clearTimeout(timer);
    options.signal?.removeEventListener('abort', abort);
  }
}

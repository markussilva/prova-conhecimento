import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useSession } from '@/entities/session';
import { getProfile, ProfileError } from '@/entities/session/api/get-profile';

export function AnalystAccess() {
  const { signIn } = useSession();
  const [token, setToken] = useState('');
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  const request = useRef<AbortController | null>(null);
  const locked = useRef(false);
  useEffect(() => () => request.current?.abort(), []);
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (locked.current) return;
    locked.current = true;
    setPending(true);
    setError('');
    const controller = new AbortController();
    request.current = controller;
    const timer = window.setTimeout(() => controller.abort('timeout'), 10000);
    try {
      const profile = await getProfile(token.trim(), controller.signal);
      if (controller.signal.aborted) return;
      if (profile.role !== 'analyst')
        throw new Error('Este acesso exige uma sessão de analista.');
      signIn({ accessToken: token.trim(), email: profile.email });
      setToken('');
    } catch (cause) {
      if (controller.signal.aborted && controller.signal.reason !== 'timeout')
        return;
      setError(
        controller.signal.reason === 'timeout'
          ? 'A conexão demorou. Tente novamente.'
          : cause instanceof ProfileError
            ? cause.message
            : 'Este acesso exige uma sessão válida de analista.',
      );
    } finally {
      window.clearTimeout(timer);
      locked.current = false;
      if (!controller.signal.aborted || controller.signal.reason === 'timeout')
        setPending(false);
    }
  }
  return (
    <details className="demo-note analyst-access">
      <summary>Acesso de analista — demonstração local</summary>
      <p>
        Use o token de analista fornecido pelo responsável pelo ambiente. A
        sessão fica somente em memória.
      </p>
      <form
        onSubmit={submit}
        aria-label="Acesso de analista"
        aria-busy={pending}
      >
        <label htmlFor="analyst-token">Token de analista</label>
        <input
          id="analyst-token"
          type="password"
          autoComplete="off"
          spellCheck={false}
          required
          value={token}
          disabled={pending}
          onChange={(event) => setToken(event.target.value)}
        />
        {error && <p role="alert">{error}</p>}
        <button type="submit" className="small-primary" disabled={pending}>
          {pending ? 'Validando sessão…' : 'Abrir console'}
        </button>
      </form>
    </details>
  );
}

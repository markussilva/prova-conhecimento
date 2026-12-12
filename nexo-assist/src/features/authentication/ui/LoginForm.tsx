import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useSession } from '@/entities/session';
import { Button } from '@/shared/ui/Button';
import { Icon } from '@/shared/ui/Icon';
import { login, LoginError } from '../api/login';

export function LoginForm() {
  const { signIn } = useSession();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [visible, setVisible] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const controller = useRef<AbortController | null>(null);
  const emailInput = useRef<HTMLInputElement>(null);
  const errorBox = useRef<HTMLDivElement>(null);
  const submitting = useRef(false);
  useEffect(() => () => controller.current?.abort(), []);
  useEffect(() => {
    if (error) errorBox.current?.focus();
  }, [error]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current) return;
    submitting.current = true;
    setError('');
    setPending(true);
    const request = new AbortController();
    controller.current = request;
    const timeout = window.setTimeout(() => request.abort('timeout'), 15000);
    try {
      const accessToken = await login({ email, password }, request.signal);
      if (!request.signal.aborted) {
        setPassword('');
        signIn({ accessToken, email: email.trim().toLowerCase() });
      }
    } catch (cause) {
      if (request.signal.aborted && request.signal.reason !== 'timeout') return;
      setError(
        request.signal.aborted
          ? 'A conexão demorou mais que o esperado. Tente novamente.'
          : cause instanceof LoginError
            ? cause.message
            : 'Não foi possível entrar. Tente novamente.',
      );
    } finally {
      window.clearTimeout(timeout);
      submitting.current = false;
      if (!request.signal.aborted || request.signal.reason === 'timeout')
        setPending(false);
    }
  }
  function chooseAccount() {
    setEmail('ana@nexo.example');
    setError('');
    emailInput.current?.focus();
  }
  return (
    <>
      <div className="login-heading">
        <span className="eyebrow">SEU PONTO DE APOIO</span>
        <h1>
          Que bom ter <br />
          você por aqui.
        </h1>
        <p>
          Entre para conversar com o Nexo
          <br className="desktop-break" /> e resolver o seu próximo chamado.
        </p>
      </div>
      <form
        onSubmit={submit}
        className="login-form"
        aria-label="Entrar no Nexo Assist"
        aria-busy={pending}
      >
        {error && (
          <div className="form-error" role="alert" tabIndex={-1} ref={errorBox}>
            {error}
          </div>
        )}
        <div className="field">
          <label htmlFor="email">E-mail corporativo</label>
          <div className="input-wrap">
            <Icon name="mail" />
            <input
              ref={emailInput}
              id="email"
              name="email"
              type="email"
              placeholder="voce@empresa.com.br"
              autoComplete="username"
              required
              maxLength={254}
              value={email}
              disabled={pending}
              onChange={(event) => setEmail(event.target.value)}
            />
          </div>
        </div>
        <div className="field">
          <label htmlFor="password">Senha</label>
          <div className="input-wrap">
            <Icon name="lock" />
            <input
              id="password"
              name="password"
              type={visible ? 'text' : 'password'}
              placeholder="Sua senha de acesso"
              autoComplete="current-password"
              required
              maxLength={200}
              value={password}
              disabled={pending}
              onChange={(event) => setPassword(event.target.value)}
            />
            <button
              className="password-toggle"
              type="button"
              aria-label={visible ? 'Ocultar senha' : 'Mostrar senha'}
              aria-pressed={visible}
              onClick={() => setVisible(!visible)}
            >
              <Icon name={visible ? 'eye-off' : 'eye'} />
            </button>
          </div>
        </div>
        <Button type="submit" disabled={pending}>
          {pending ? (
            <>
              <span className="spinner" aria-hidden="true" /> Entrando…
            </>
          ) : (
            'Entrar'
          )}
        </Button>
        <p className="secure-note">
          <Icon name="shield" width="15" height="15" />
          Seu atendimento começa com uma conversa.
        </p>
      </form>
      <aside className="demo-note" aria-label="Acesso de demonstração">
        <div className="demo-note__heading">
          <span className="demo-label">DEMONSTRAÇÃO</span>
          <button type="button" disabled={pending} onClick={chooseAccount}>
            Usar conta de exemplo
          </button>
        </div>
        <p>
          Use <strong>ana@nexo.example</strong>, bruno@nexo.example ou
          carla@nexo.example com qualquer senha não vazia.
        </p>
      </aside>
    </>
  );
}

import { useEffect, useRef } from 'react';
import type { ProfileState } from '@/entities/session';
import { Icon } from '@/shared/ui/Icon';
import { Button } from '@/shared/ui/Button';
export function ProfilePage({
  state,
  onRetry,
  onSignOut,
}: {
  state: ProfileState;
  onRetry: () => void;
  onSignOut: () => void;
}) {
  const content = useRef<HTMLElement>(null);
  useEffect(() => {
    content.current?.focus();
  }, []);
  return (
    <main
      ref={content}
      aria-busy={state.status === 'loading'}
      className="profile-main"
      id="profile-content"
      tabIndex={-1}
    >
      <div className="profile-heading">
        <span className="eyebrow">SUA CONTA, SEU ESPAÇO</span>
        <h1>
          Meu perfil<span>.</span>
        </h1>
        <p>Seus dados de acesso ao service desk de TI.</p>
      </div>
      {state.status === 'loading' && (
        <div className="profile-loading" role="status">
          <span className="profile-loader" aria-hidden="true" />
          Carregando seus dados…
        </div>
      )}
      {state.status === 'error' && (
        <section className="profile-error" role="alert">
          <span className="error-symbol">
            <Icon name="shield" />
          </span>
          <h2>Não conseguimos carregar seu perfil</h2>
          <p>{state.message}</p>
          <Button onClick={state.unauthorized ? onSignOut : onRetry}>
            {state.unauthorized ? 'Voltar ao login' : 'Tentar novamente'}
          </Button>
        </section>
      )}
      {state.status === 'ready' && (
        <>
          <section
            className="profile-card"
            aria-labelledby="personal-data-title"
          >
            <div className="profile-card-heading">
              <span className="section-icon">
                <Icon name="user" />
              </span>
              <div>
                <h2 id="personal-data-title">Dados pessoais</h2>
                <p>As informações que identificam você.</p>
              </div>
              <span className="readonly-badge">
                <Icon name="lock" width="12" height="12" />
                Somente leitura
              </span>
            </div>
            <dl className="profile-fields">
              <div>
                <dt>Nome completo</dt>
                <dd>{state.profile.name}</dd>
              </div>
              <div>
                <dt>E-mail corporativo</dt>
                <dd>
                  <span className="profile-email">{state.profile.email}</span>
                </dd>
              </div>
              <div>
                <dt>Tipo de conta</dt>
                <dd>
                  <span className="role-badge">
                    {state.profile.role === 'employee'
                      ? 'Funcionário'
                      : 'Analista'}
                  </span>
                </dd>
              </div>
            </dl>
            <div className="profile-card-note">
              <Icon name="shield" width="15" height="15" />
              <p>Seus dados estão vinculados à sua conta de acesso.</p>
            </div>
          </section>
          <section
            className="profile-card security-card"
            aria-labelledby="security-title"
          >
            <div className="profile-card-heading">
              <span className="section-icon">
                <Icon name="lock" />
              </span>
              <div>
                <h2 id="security-title">Acesso e segurança</h2>
                <p>Informações sobre sua autenticação.</p>
              </div>
            </div>
            <div className="security-content">
              <div>
                <span className="security-label">Senha</span>
                <p>Acesso de demonstração</p>
              </div>
              <button
                className="outline-button"
                disabled
                type="button"
                aria-describedby="password-note"
              >
                <Icon name="lock" width="15" height="15" />
                Redefinir senha
              </button>
            </div>
            <p className="security-note" id="password-note">
              {state.profile.role === 'analyst'
                ? 'Neste ambiente, entre com um token de analista válido. '
                : 'Neste ambiente, use uma senha não vazia para entrar. '}
              A redefinição de senha não está disponível para contas de
              demonstração.
            </p>
          </section>
          <div className="profile-bottom-note">
            <Icon name="message" width="17" height="17" />
            <p>Mais clareza para você. Mais contexto para quem ajuda.</p>
          </div>
        </>
      )}
    </main>
  );
}

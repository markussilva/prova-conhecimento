import { LoginForm, AnalystAccess } from '@/features/authentication';
import { Brand } from '@/shared/ui/Brand';
import { Icon } from '@/shared/ui/Icon';

export function LoginPage() {
  return (
    <main className="login-page">
      <section className="story-panel" aria-labelledby="story-title">
        <Brand light />
        <div className="story-content">
          <div className="story-kicker">
            <span />
            TECNOLOGIA A FAVOR DE PESSOAS
          </div>
          <h2 id="story-title">
            Seu problema de TI, <br />
            resolvido em uma <br />
            <em>conversa.</em>
          </h2>
          <p className="story-description">
            Menos complicação. Mais tempo para o que importa. <br />O Nexo
            conecta você à ajuda certa.
          </p>
          <div
            className="conversation-preview"
            aria-label="Exemplo ilustrativo de atendimento"
          >
            <span className="preview-caption">
              UMA CONVERSA PODE MUDAR SEU DIA
            </span>
            <div className="preview-user">Meu notebook não conecta à VPN.</div>
            <div className="preview-agent">
              <span className="agent-avatar">
                <Icon name="message" width="17" height="17" />
              </span>
              <div>
                <span className="agent-name">Nexo Assist</span>
                <p>
                  Vamos resolver isso juntos. <br />
                  Me conta: aparece alguma mensagem de erro?
                </p>
              </div>
            </div>
            <div className="preview-note">
              <Icon name="check" width="14" height="14" />
              Contexto em primeiro lugar. Você não precisa repetir tudo.
            </div>
          </div>
        </div>
        <div className="story-footer">
          <span>Um só lugar para seguir em frente.</span>
          <div className="story-capabilities">
            <span>Orientação</span>
            <span>Chamados</span>
            <span>Suporte humano</span>
          </div>
        </div>
        <div className="story-orbit story-orbit--one" aria-hidden="true" />
        <div className="story-orbit story-orbit--two" aria-hidden="true" />
      </section>
      <section className="access-panel" aria-label="Acesso à conta">
        <div className="access-top">
          <span>Service desk de TI</span>
          <span className="access-top__detail">Feito para facilitar.</span>
        </div>
        <div className="access-content">
          <LoginForm />
          <AnalystAccess />
        </div>
        <footer className="access-footer">
          <span>© {new Date().getFullYear()} Nexo Assist</span>
          <span>Service desk de TI</span>
        </footer>
      </section>
    </main>
  );
}

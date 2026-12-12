import type { ReactNode } from 'react';
import { Brand } from '@/shared/ui/Brand';
import { Icon } from '@/shared/ui/Icon';
export function EmployeeLayout({
  children,
  name,
  email,
  onSignOut,
  page,
  onNavigate,
  analyst = false,
  navigationLocked = false,
  contentId = page === 'profile' ? 'profile-content' : 'attendance-content',
}: {
  children: ReactNode;
  name?: string;
  email: string;
  onSignOut: () => void;
  page: 'attendance' | 'profile';
  onNavigate: (page: 'attendance' | 'profile') => void;
  analyst?: boolean;
  navigationLocked?: boolean;
  contentId?: 'profile-content' | 'attendance-content';
}) {
  const initials = name
    ? name
        .split(/\s+/)
        .map((word) => word[0])
        .filter(Boolean)
        .slice(0, 2)
        .join('')
    : email[0]?.toUpperCase();
  return (
    <div className="employee-layout">
      <a href={`#${contentId}`} className="skip-link">
        Ir para o conteúdo
      </a>
      <aside className="employee-sidebar">
        <Brand />
        <div className="sidebar-navigation">
          <p className="sidebar-caption">SEU ESPAÇO</p>
          <nav aria-label="Navegação principal">
            <button
              type="button"
              className={`sidebar-link ${page === 'attendance' ? 'sidebar-link--active' : ''}`}
              aria-current={page === 'attendance' ? 'page' : undefined}
              onClick={() => onNavigate('attendance')}
              disabled={navigationLocked}
            >
              <Icon name="message" />
              {analyst ? 'Console do analista' : 'Atendimento'}
            </button>
            <button
              type="button"
              className={`sidebar-link ${page === 'profile' ? 'sidebar-link--active' : ''}`}
              aria-current={page === 'profile' ? 'page' : undefined}
              onClick={() => onNavigate('profile')}
              disabled={navigationLocked}
            >
              <Icon name="user" />
              Meu perfil
            </button>
          </nav>
        </div>
        <div className="sidebar-account">
          <div className="sidebar-identity">
            <span className="avatar">{initials}</span>
            <div>
              <strong>{name ?? 'Minha conta'}</strong>
              <span title={email}>{email}</span>
            </div>
          </div>
          <button className="sign-out" type="button" onClick={onSignOut}>
            <Icon name="logout" width="17" height="17" />
            Sair da conta
          </button>
        </div>
        <div className="sidebar-decoration" aria-hidden="true">
          <span>N</span>
        </div>
      </aside>
      <div className="employee-main">
        <header className="employee-header">
          <div className="breadcrumb">
            <span>Service desk de TI</span>
            <span aria-hidden="true">/</span>
            <strong>
              {page === 'profile'
                ? 'Meu perfil'
                : analyst
                  ? 'Console do analista'
                  : 'Atendimento'}
            </strong>
          </div>
          <span className="header-account">
            <Icon name="shield" width="16" height="16" />
            Sua conta
          </span>
        </header>
        {children}
        <footer className="employee-footer">
          <span>© {new Date().getFullYear()} Nexo Assist</span>
          <span>Um só lugar para seguir em frente.</span>
        </footer>
      </div>
    </div>
  );
}

import { useState } from 'react';
import { SessionProvider } from './providers/SessionProvider';
import { LoginPage } from '@/pages/login/LoginPage';
import { ProfilePage } from '@/pages/profile/ProfilePage';
import { AttendancePage } from '@/pages/attendance/AttendancePage';
import { useProfile, useSession, type ProfileState } from '@/entities/session';
import { useConversation } from '@/features/conversation';
import { EmployeeLayout } from './layouts/EmployeeLayout';
import { AnalystConsolePage } from '@/pages/analyst-console/AnalystConsolePage';
function EmployeeWorkspace({
  accessToken,
  name,
  onSignOut,
  page,
  state,
  retry,
}: {
  accessToken: string;
  name: string;
  onSignOut: () => void;
  page: 'attendance' | 'profile';
  state: ProfileState;
  retry: () => void;
}) {
  const chat = useConversation(accessToken, page === 'attendance');
  return page === 'attendance' ? (
    <AttendancePage chat={chat} name={name} onSignOut={onSignOut} />
  ) : (
    <ProfilePage state={state} onRetry={retry} onSignOut={onSignOut} />
  );
}
function Workspace({
  accessToken,
  email,
  onSignOut,
}: {
  accessToken: string;
  email: string;
  onSignOut: () => void;
}) {
  const [page, setPage] = useState<'attendance' | 'profile'>('attendance');
  const [navigationLocked, setNavigationLocked] = useState(false);
  const { state, identity, retry } = useProfile(
    accessToken,
    page === 'profile',
  );
  const expired = state.status === 'error' && state.unauthorized;
  function navigate(next: 'attendance' | 'profile') {
    if (navigationLocked || expired || !identity) return;
    if (next === 'profile' && page !== 'profile') retry();
    setPage(next);
  }
  return (
    <EmployeeLayout
      name={identity?.name}
      email={identity?.email ?? email}
      page={page}
      onNavigate={navigate}
      onSignOut={onSignOut}
      analyst={identity?.role === 'analyst'}
      navigationLocked={navigationLocked || expired || !identity}
      contentId={
        page === 'profile' || !identity
          ? 'profile-content'
          : 'attendance-content'
      }
    >
      {identity?.role === 'employee' && !expired ? (
        <EmployeeWorkspace
          accessToken={accessToken}
          name={identity.name}
          onSignOut={onSignOut}
          page={page}
          state={state}
          retry={retry}
        />
      ) : page === 'attendance' && identity?.role === 'analyst' && !expired ? (
        <AnalystConsolePage
          token={accessToken}
          analystId={identity.id}
          onSignOut={onSignOut}
          onLockChange={setNavigationLocked}
        />
      ) : (
        <ProfilePage state={state} onRetry={retry} onSignOut={onSignOut} />
      )}
    </EmployeeLayout>
  );
}
function ApplicationContent() {
  const { session, signOut } = useSession();
  return session ? (
    <Workspace
      key={session.email}
      accessToken={session.accessToken}
      email={session.email}
      onSignOut={signOut}
    />
  ) : (
    <LoginPage />
  );
}
export function App() {
  return (
    <SessionProvider>
      <ApplicationContent />
    </SessionProvider>
  );
}

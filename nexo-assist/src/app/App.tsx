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
  const { state, retry } = useProfile(accessToken);
  const name = state.status === 'ready' ? state.profile.name : undefined;
  return (
    <EmployeeLayout
      name={name}
      email={email}
      page={page}
      onNavigate={setPage}
      onSignOut={onSignOut}
      analyst={state.status === 'ready' && state.profile.role === 'analyst'}
      navigationLocked={navigationLocked}
    >
      {state.status === 'ready' && state.profile.role === 'employee' ? (
        <EmployeeWorkspace
          accessToken={accessToken}
          name={state.profile.name}
          onSignOut={onSignOut}
          page={page}
          state={state}
          retry={retry}
        />
      ) : page === 'attendance' && state.status === 'ready' ? (
        <AnalystConsolePage
          token={accessToken}
          analystId={state.profile.id}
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

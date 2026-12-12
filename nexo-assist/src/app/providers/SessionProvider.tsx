import { useState, type ReactNode } from 'react';
import {
  SessionContext,
  type Session,
} from '@/entities/session/model/session-context';
export function SessionProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  return (
    <SessionContext.Provider
      value={{ session, signIn: setSession, signOut: () => setSession(null) }}
    >
      {children}
    </SessionContext.Provider>
  );
}

import { createContext } from 'react';
export interface Session {
  accessToken: string;
  email: string;
}
export const SessionContext = createContext<{
  session: Session | null;
  signIn: (session: Session) => void;
  signOut: () => void;
} | null>(null);

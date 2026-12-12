import { useContext } from 'react';
import { SessionContext } from './session-context';
export function useSession() {
  const value = useContext(SessionContext);
  if (!value) throw new Error('SessionProvider ausente.');
  return value;
}

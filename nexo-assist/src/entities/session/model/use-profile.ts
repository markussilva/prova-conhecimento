import { useEffect, useState } from 'react';
import { getProfile, ProfileError, type UserProfile } from '../api/get-profile';
export type ProfileState =
  | { status: 'loading' }
  | { status: 'ready'; profile: UserProfile }
  | { status: 'error'; message: string; unauthorized: boolean };
export function useProfile(accessToken: string) {
  const [state, setState] = useState<ProfileState>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort('timeout'), 10000);
    getProfile(accessToken, controller.signal)
      .then((profile) => {
        if (!controller.signal.aborted) setState({ status: 'ready', profile });
      })
      .catch((cause) => {
        if (controller.signal.aborted && controller.signal.reason !== 'timeout')
          return;
        setState({
          status: 'error',
          message:
            controller.signal.reason === 'timeout'
              ? 'A conexão demorou mais que o esperado. Tente novamente.'
              : cause instanceof ProfileError
                ? cause.message
                : 'Não foi possível carregar seu perfil.',
          unauthorized: cause instanceof ProfileError && cause.unauthorized,
        });
      })
      .finally(() => window.clearTimeout(timeout));
    return () => {
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, [accessToken, attempt]);
  return {
    state,
    retry: () => {
      setState({ status: 'loading' });
      setAttempt((value) => value + 1);
    },
  };
}

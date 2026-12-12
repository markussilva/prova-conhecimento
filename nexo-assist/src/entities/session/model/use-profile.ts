import { useCallback, useEffect, useRef, useState } from 'react';
import { getProfile, ProfileError, type UserProfile } from '../api/get-profile';
export type ProfileState =
  | { status: 'loading' }
  | { status: 'ready'; profile: UserProfile }
  | { status: 'error'; message: string; unauthorized: boolean };
export function useProfile(accessToken: string, revalidateOnFocus = false) {
  const [stored, setStored] = useState<{
    token: string;
    state: ProfileState;
    identity?: UserProfile;
  }>({ token: accessToken, state: { status: 'loading' } });
  const [attempt, setAttempt] = useState(0);
  const request = useRef<AbortController | null>(null);
  const state: ProfileState =
    stored.token === accessToken ? stored.state : { status: 'loading' };
  const identity = stored.token === accessToken ? stored.identity : undefined;
  const unauthorized = state.status === 'error' && state.unauthorized;
  const retry = useCallback(() => {
    request.current?.abort();
    request.current = null;
    setStored((current) => ({
      token: accessToken,
      state: { status: 'loading' },
      identity: current.token === accessToken ? current.identity : undefined,
    }));
    setAttempt((value) => value + 1);
  }, [accessToken]);
  useEffect(() => {
    const controller = new AbortController();
    request.current = controller;
    const timeout = window.setTimeout(() => controller.abort('timeout'), 10000);
    getProfile(accessToken, controller.signal)
      .then((profile) => {
        if (request.current === controller && !controller.signal.aborted)
          setStored({
            token: accessToken,
            state: { status: 'ready', profile },
            identity: profile,
          });
      })
      .catch((cause) => {
        if (
          request.current !== controller ||
          (controller.signal.aborted && controller.signal.reason !== 'timeout')
        )
          return;
        const expired = cause instanceof ProfileError && cause.unauthorized;
        setStored((current) => ({
          token: accessToken,
          identity: expired
            ? undefined
            : current.token === accessToken
              ? current.identity
              : undefined,
          state: {
            status: 'error',
            message:
              controller.signal.reason === 'timeout'
                ? 'A conexão demorou mais que o esperado. Tente novamente.'
                : cause instanceof ProfileError
                  ? cause.message
                  : 'Não foi possível carregar seu perfil.',
            unauthorized: expired,
          },
        }));
      })
      .finally(() => window.clearTimeout(timeout));
    return () => {
      window.clearTimeout(timeout);
      controller.abort();
      if (request.current === controller) request.current = null;
    };
  }, [accessToken, attempt]);
  useEffect(() => {
    if (!revalidateOnFocus || unauthorized) return;
    const revalidate = () => {
      if (document.visibilityState === 'visible') retry();
    };
    window.addEventListener('focus', revalidate);
    document.addEventListener('visibilitychange', revalidate);
    return () => {
      window.removeEventListener('focus', revalidate);
      document.removeEventListener('visibilitychange', revalidate);
    };
  }, [revalidateOnFocus, unauthorized, retry]);
  return {
    state,
    identity,
    retry,
  };
}

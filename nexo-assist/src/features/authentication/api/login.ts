import { assistApiUrl } from '@/shared/config/environment';

export interface LoginCredentials {
  email: string;
  password: string;
}
export class LoginError extends Error {}

export async function login(
  credentials: LoginCredentials,
  signal?: AbortSignal,
): Promise<string> {
  let response: Response;
  try {
    response = await fetch(`${assistApiUrl}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: credentials.email.trim().toLowerCase(),
        password: credentials.password,
      }),
      signal,
      cache: 'no-store',
    });
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new LoginError(
      'Não foi possível conectar. Verifique sua conexão e tente novamente.',
    );
  }
  if (response.status === 401)
    throw new LoginError(
      'Conta não encontrada. Use um dos e-mails de demonstração abaixo.',
    );
  if (response.status === 403)
    throw new LoginError(
      'O acesso de demonstração está desativado neste ambiente.',
    );
  if (!response.ok)
    throw new LoginError(
      'Não foi possível entrar agora. Tente novamente em instantes.',
    );
  let data: unknown;
  try {
    data = await response.json();
  } catch {
    throw new LoginError(
      'O servidor retornou uma resposta inválida. Tente novamente.',
    );
  }
  if (
    typeof data !== 'object' ||
    data === null ||
    !('accessToken' in data) ||
    typeof data.accessToken !== 'string' ||
    !data.accessToken.trim()
  ) {
    throw new LoginError(
      'O servidor não confirmou seu acesso. Tente novamente.',
    );
  }
  return data.accessToken;
}

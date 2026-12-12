import { assistApiUrl } from '@/shared/config/environment';
export interface UserProfile {
  id: string;
  name: string;
  email: string;
  role: 'employee' | 'analyst';
}
export class ProfileError extends Error {
  constructor(
    message: string,
    public readonly unauthorized = false,
  ) {
    super(message);
  }
}
export async function getProfile(
  accessToken: string,
  signal: AbortSignal,
): Promise<UserProfile> {
  let response: Response;
  try {
    response = await fetch(`${assistApiUrl}/auth/me`, {
      headers: { Authorization: `Bearer ${accessToken}` },
      signal,
      cache: 'no-store',
    });
  } catch (cause) {
    if (signal.aborted) throw cause;
    throw new ProfileError(
      'Não foi possível carregar seu perfil. Verifique sua conexão e tente novamente.',
    );
  }
  if (response.status === 401)
    throw new ProfileError(
      'Sua sessão não está mais válida. Entre novamente para continuar.',
      true,
    );
  if (!response.ok)
    throw new ProfileError(
      'Seu perfil não está disponível no momento. Tente novamente.',
    );
  let data: unknown;
  try {
    data = await response.json();
  } catch {
    throw new ProfileError(
      'Não foi possível confirmar os dados do seu perfil.',
    );
  }
  if (
    !data ||
    typeof data !== 'object' ||
    !('id' in data) ||
    typeof data.id !== 'string' ||
    !data.id.trim() ||
    !('name' in data) ||
    typeof data.name !== 'string' ||
    !data.name.trim() ||
    !('email' in data) ||
    typeof data.email !== 'string' ||
    !data.email.trim() ||
    !('role' in data) ||
    (data.role !== 'employee' && data.role !== 'analyst')
  )
    throw new ProfileError(
      'Não foi possível confirmar os dados do seu perfil.',
    );
  return {
    id: data.id,
    name: data.name,
    email: data.email,
    role: data.role,
  };
}

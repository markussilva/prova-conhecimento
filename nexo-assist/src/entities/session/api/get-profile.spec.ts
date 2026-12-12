import {
  afterAll,
  beforeEach,
  describe,
  expect,
  it,
  jest,
} from '@jest/globals';
jest.unstable_mockModule('@/shared/config/environment', () => ({
  assistApiUrl: '/api/v1',
}));
const { getProfile } = await import('./get-profile');
const originalFetch = globalThis.fetch;
const transport = jest.fn<typeof fetch>();
const signal = new AbortController().signal;
const profile = {
  id: 'demo-id',
  name: 'Markus Silva',
  email: 'markus@nexo.example',
  role: 'employee',
};
function response(status: number, data: unknown): Response {
  return {
    status,
    ok: status >= 200 && status < 300,
    json: async () => data,
  } as Response;
}
beforeEach(() => {
  transport.mockReset();
  globalThis.fetch = transport;
});
afterAll(() => {
  globalThis.fetch = originalFetch;
});
describe('consulta autenticada do perfil', () => {
  it('usa Bearer no header e não envia identidade na URL', async () => {
    transport.mockResolvedValue(response(200, profile));
    await expect(getProfile('test-token', signal)).resolves.toEqual(profile);
    expect(transport).toHaveBeenCalledWith(
      '/api/v1/auth/me',
      expect.objectContaining({
        headers: { Authorization: 'Bearer test-token' },
        cache: 'no-store',
      }),
    );
  });
  it('solicita novo login quando a sessão não é mais válida', async () => {
    transport.mockResolvedValue(response(401, {}));
    await expect(getProfile('test-token', signal)).rejects.toMatchObject({
      unauthorized: true,
    });
  });
  it('não apresenta detalhes internos de erros do servidor', async () => {
    transport.mockResolvedValue(
      response(500, { message: 'internal secret details' }),
    );
    await expect(getProfile('test-token', signal)).rejects.toThrow(
      'não está disponível',
    );
  });
  it('recusa nome ausente em vez de inventar identidade', async () => {
    transport.mockResolvedValue(response(200, { ...profile, name: '' }));
    await expect(getProfile('test-token', signal)).rejects.toThrow(
      'confirmar os dados',
    );
  });
  it('recusa papel desconhecido na resposta', async () => {
    transport.mockResolvedValue(response(200, { ...profile, role: 'admin' }));
    await expect(getProfile('test-token', signal)).rejects.toThrow(
      'confirmar os dados',
    );
  });
  it('permite uma recuperação explícita após falha de rede', async () => {
    transport.mockRejectedValue(new TypeError('Failed to fetch'));
    await expect(getProfile('test-token', signal)).rejects.toThrow(
      'Verifique sua conexão',
    );
  });
  it('aceita analista e projeta somente os campos públicos do perfil', async () => {
    const analyst = {
      ...profile,
      role: 'analyst',
      email: 'suporte@nexo.example',
    };
    transport.mockResolvedValue(
      response(200, {
        ...analyst,
        accessToken: 'never-render',
        password: 'never-render',
        internal: 'private',
      }),
    );
    await expect(getProfile('test-token', signal)).resolves.toEqual(analyst);
  });
  it.each([{ id: '  ' }, { email: '  ' }])(
    'recusa identidade vazia após trim: %j',
    async (invalid) => {
      transport.mockResolvedValue(response(200, { ...profile, ...invalid }));
      await expect(getProfile('test-token', signal)).rejects.toThrow(
        'confirmar os dados',
      );
    },
  );
  it('recusa JSON inválido sem apresentar o corpo retornado', async () => {
    transport.mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => {
        throw new SyntaxError('private raw response');
      },
    } as unknown as Response);
    await expect(getProfile('test-token', signal)).rejects.toThrow(
      'confirmar os dados',
    );
  });
});

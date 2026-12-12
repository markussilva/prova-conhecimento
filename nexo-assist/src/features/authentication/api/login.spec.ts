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
const { login } = await import('./login');
const originalFetch = globalThis.fetch;
const transport = jest.fn<typeof fetch>();
function response(status: number, body: unknown): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  } as Response;
}
beforeEach(() => {
  transport.mockReset();
  globalThis.fetch = transport;
});
afterAll(() => {
  globalThis.fetch = originalFetch;
});

describe('acesso por contrato HTTP', () => {
  it('normaliza e-mail e recebe somente o token confirmado pelo servidor', async () => {
    transport.mockResolvedValue(
      response(201, { accessToken: 'demo-test-token' }),
    );
    await expect(
      login({ email: ' ANA@NEXO.EXAMPLE ', password: 'demo' }),
    ).resolves.toBe('demo-test-token');
    expect(transport).toHaveBeenCalledWith(
      '/api/v1/auth/login',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ email: 'ana@nexo.example', password: 'demo' }),
      }),
    );
  });
  it('informa conta desconhecida sem tratar 401 como sessão iniciada', async () => {
    transport.mockResolvedValue(response(401, {}));
    await expect(
      login({ email: 'outra@nexo.example', password: 'demo' }),
    ).rejects.toThrow('Conta não encontrada');
  });
  it('distingue ambiente com login demo desativado', async () => {
    transport.mockResolvedValue(response(403, {}));
    await expect(
      login({ email: 'ana@nexo.example', password: 'demo' }),
    ).rejects.toThrow('desativado');
  });
  it('não aceita resposta de sucesso sem token', async () => {
    transport.mockResolvedValue(response(200, { accessToken: '' }));
    await expect(
      login({ email: 'ana@nexo.example', password: 'demo' }),
    ).rejects.toThrow('não confirmou');
  });
  it('não expõe erros internos do servidor ao usuário', async () => {
    transport.mockResolvedValue(
      response(500, { message: 'internal database details' }),
    );
    await expect(
      login({ email: 'ana@nexo.example', password: 'demo' }),
    ).rejects.toThrow('Tente novamente em instantes');
  });
  it('traduz indisponibilidade de rede em mensagem recuperável', async () => {
    transport.mockRejectedValue(new TypeError('Failed to fetch'));
    await expect(
      login({ email: 'ana@nexo.example', password: 'demo' }),
    ).rejects.toThrow('Verifique sua conexão');
  });
});

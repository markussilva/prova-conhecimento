import { describe, expect, it, jest } from '@jest/globals';
jest.unstable_mockModule('@/shared/config/environment', () => ({
  assistApiUrl: '/api/v1',
}));
const { makeWrite, parseSnapshot } = await import('./conversations');
const id = '00000000-0000-4000-8000-000000000004';
const message = {
  id,
  role: 'assistant',
  content: 'Confira seu rascunho.',
  request_id: null,
  reply_to: null,
};
describe('contratos do atendimento', () => {
  it.each(['waiting', 'human'] as const)(
    'envia mensagem humana em %s sem acionar o agent',
    (state) => {
      expect(
        makeWrite(id, state, { content: 'Mais detalhes' }, 'stable-id').path,
      ).toBe(`/conversations/${id}/human-messages`);
    },
  );
  it('confirma somente o ID do rascunho, sem reconstruir payload ou dono', () => {
    const write = makeWrite(
      id,
      'agent',
      { command: { type: 'confirm_draft', draftId: id } },
      'stable-id',
    );
    expect(write.path).toBe(`/conversations/${id}/commands`);
    expect(write.body).toEqual({
      requestId: 'stable-id',
      command: { type: 'confirm_draft', draftId: id },
    });
  });
  it('recusa estado que não pertence à máquina de atendimento', () => {
    expect(() =>
      parseSnapshot({
        conversation: { id, state: 'online', message_count: 0 },
        messages: [],
      }),
    ).toThrow();
  });
  it('não renderiza um draft malformado que poderia produzir uma confirmação inválida', () => {
    expect(() =>
      parseSnapshot({
        conversation: { id, state: 'agent', message_count: 1 },
        messages: [
          { ...message, response: [{ type: 'draft', draft: { id } }] },
        ],
      }),
    ).toThrow();
  });
  it('preserva autoria do analista e blocos reais de conhecimento', () => {
    const snapshot = {
      conversation: { id, state: 'human', message_count: 1 },
      messages: [
        {
          ...message,
          role: 'analyst',
          response: [
            {
              type: 'articles',
              articles: [
                { id: 'vpn', title: 'VPN', content: 'Orientação real.' },
              ],
            },
          ],
        },
      ],
    };
    expect(parseSnapshot(snapshot).messages[0]!.role).toBe('analyst');
  });
});

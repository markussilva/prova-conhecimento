import { DraftConflictError } from '../../domain/chamados.gateway.js';
import { ConduzirChamadoUseCase } from './conduzir-chamado.usecase.js';
import 'reflect-metadata';
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  jest,
} from '@jest/globals';
import { ProcessarMensagemUseCase } from './processar-mensagem.usecase.js';
import { ConversaRepository } from '../../../conversa/domain/repositories/conversa.repository.js';
import { Interpreter, type Interpretation } from '@nexo/agent';
import { ChamadosGateway } from '../../domain/chamados.gateway.js';
import type { ConversationSnapshot } from '../../../conversa/domain/entities/conversa.entity.js';
class Repository extends ConversaRepository {
  withAttendance: ConversaRepository['withAttendance'] = async () => {
    throw new Error('Unused test port');
  };
  create = jest.fn<ConversaRepository['create']>();
  list = jest.fn<ConversaRepository['list']>();
  read = jest.fn<ConversaRepository['read']>();
  send = jest.fn<ConversaRepository['send']>();
  transition = jest.fn<ConversaRepository['transition']>();
  processingSnapshot = jest.fn<ConversaRepository['processingSnapshot']>();
  sendHuman = jest.fn<ConversaRepository['sendHuman']>();
  completeCommand = jest.fn<ConversaRepository['completeCommand']>();
  complete = jest.fn<ConversaRepository['complete']>();
}
class TestInterpreter extends Interpreter {
  interpret = jest.fn<Interpreter['interpret']>();
}
class Gateway extends ChamadosGateway {
  operate = jest.fn<ChamadosGateway['operate']>();
  prepare = jest.fn<ChamadosGateway['prepare']>();
  confirm = jest.fn<ChamadosGateway['confirm']>();
  articles = jest.fn<ChamadosGateway['articles']>();
  tickets = jest.fn<ChamadosGateway['tickets']>();
}
const snapshot: ConversationSnapshot = {
  conversation: {
    id: 'c1',
    owner_id: 'owner-1',
    state: 'agent',
    analyst_id: null,
    message_count: 1,
    version: 2,
    summary: null,
  },
  messages: [],
};
describe('orquestração segura do agent', () => {
  let repo: Repository;
  let interpreter: TestInterpreter;
  let gateway: Gateway;
  let useCase: ProcessarMensagemUseCase;
  afterEach(() => {
    jest.restoreAllMocks();
  });
  beforeEach(() => {
    jest.replaceProperty(process, 'env', {
      ...process.env,
      NODE_ENV: 'test',
      ASSIST_PORT: '3000',
      CHAMADOS_PORT: '3001',
      REDIS_HOST: '127.0.0.1',
      REDIS_PORT: '6379',
      LLM_MODEL: '',
      AGENT_CONFIDENCE_THRESHOLD: '0.8',
    });
    process.env.ASSIST_DATABASE_URL = 'postgresql://localhost/assist';
    process.env.CHAMADOS_DATABASE_URL = 'postgresql://localhost/chamados';
    process.env.JWT_SECRET = 'a'.repeat(32);
    process.env.CHAMADOS_API_URL = 'http://localhost:3001';
    process.env.LLM_MODE = 'disabled';
    repo = new Repository();
    interpreter = new TestInterpreter();
    gateway = new Gateway();
    gateway.tickets.mockResolvedValue([]);
    repo.processingSnapshot.mockResolvedValue(snapshot);
    useCase = new ProcessarMensagemUseCase(
      repo,
      interpreter,
      gateway,
      new ConduzirChamadoUseCase(gateway),
    );
  });
  const decide = (intent: Interpretation['intent'], confidence = 0.9) => ({
    intent,
    confidence,
    reason: 'resumo de decisão',
    query: 'VPN',
  });
  it('não chama modelo nem ferramentas para job já tratado ou conversa pausada', async () => {
    repo.processingSnapshot.mockResolvedValue(null);
    await useCase.execute('m1');
    expect(interpreter.interpret).not.toHaveBeenCalled();
    expect(repo.complete).not.toHaveBeenCalled();
  });
  it.each([decide('knowledge', 0.2), decide('handoff')])(
    'transfere por baixa confiança ou pedido explícito',
    async (decision) => {
      interpreter.interpret.mockResolvedValue(decision);
      await useCase.execute('m1');
      expect(repo.complete.mock.calls[0]?.[4]).toBe(true);
      expect(gateway.articles).not.toHaveBeenCalled();
    },
  );
  it('busca artigos com identidade persistida e registra as fontes reais', async () => {
    interpreter.interpret.mockResolvedValue(decide('knowledge'));
    gateway.articles.mockResolvedValue([
      { id: 'vpn-809', title: 'VPN', content: 'Windows 10 apenas', tags: [] },
    ]);
    await useCase.execute('m1');
    expect(gateway.articles.mock.calls[0]?.[0].sub).toBe('owner-1');
    expect(repo.complete.mock.calls[0]?.[3].sourceIds).toEqual(['vpn-809']);
    expect(repo.complete.mock.calls[0]?.[2]).toContain('Windows 10 apenas');
  });
  it('sem evidência transfere sem inventar resposta', async () => {
    interpreter.interpret.mockResolvedValue(decide('knowledge'));
    gateway.articles.mockResolvedValue([]);
    await useCase.execute('m1');
    expect(repo.complete.mock.calls[0]?.[4]).toBe(true);
  });
  it('consulta apenas chamados do dono e transfere se vencido', async () => {
    interpreter.interpret.mockResolvedValue(decide('list_tickets'));
    gateway.tickets.mockResolvedValue([
      {
        id: 't1',
        draft: { title: 'VPN' },
        status: 'open',
        deadline: '2000-01-01T00:00:00Z',
      },
    ]);
    await useCase.execute('m1');
    expect(gateway.tickets.mock.calls[0]?.[0].sub).toBe('owner-1');
    expect(repo.complete.mock.calls[0]?.[4]).toBe(true);
  });
  it('lista vazia é resposta normal', async () => {
    interpreter.interpret.mockResolvedValue(decide('list_tickets'));
    gateway.tickets.mockResolvedValue([]);
    await useCase.execute('m1');
    expect(repo.complete.mock.calls[0]?.[2]).toBe(
      'Você ainda não possui chamados.',
    );
    expect(repo.complete.mock.calls[0]?.[4]).toBe(false);
  });
  it.each(['out_of_scope', 'clarify'] as const)(
    'responde %s sem consulta nem escrita',
    async (intent) => {
      interpreter.interpret.mockResolvedValue(decide(intent));
      await useCase.execute('m1');
      expect(repo.complete.mock.calls[0]?.[4]).toBe(false);
      expect(gateway.tickets).not.toHaveBeenCalled();
    },
  );
  it.each(['create_ticket', 'update_ticket'] as const)(
    '%s coleta campos ou seleção sem mutação implícita',
    async (intent) => {
      interpreter.interpret.mockResolvedValue(decide(intent));
      await useCase.execute('m1');
      expect(repo.complete.mock.calls[0]?.[4]).toBe(false);
      expect(gateway.confirm).not.toHaveBeenCalled();
    },
  );
  it('falha transitória é propagada para retry, sem sucesso fictício', async () => {
    interpreter.interpret.mockResolvedValue(decide('list_tickets'));
    gateway.tickets.mockRejectedValue(new Error('503'));
    await expect(useCase.execute('m1')).rejects.toThrow('503');
    expect(repo.complete).not.toHaveBeenCalled();
  });
  it.each(['confirm_draft', 'cancel_draft', 'select_ticket'] as const)(
    'executa comando %s sem chamar LLM',
    async (type) => {
      const draftId = '00000000-0000-4000-8000-000000000001';
      const command =
        type === 'select_ticket'
          ? { type, ticketId: 'other' }
          : { type, draftId };
      const data = {
        ...snapshot,
        conversation: {
          ...snapshot.conversation,
          context: {
            pendingDraft: {
              id: draftId,
            } as import('@nexo/shared').DraftPreview,
          },
        },
        messages: [
          {
            id: 'm1',
            conversation_id: 'c1',
            role: 'user' as const,
            content: 'ação',
            request_id: null,
            reply_to: null,
            trace: null,
            command,
          },
        ],
      };
      repo.processingSnapshot.mockResolvedValue(data);
      gateway.confirm.mockResolvedValue({
        id: 't1',
        draft: { title: 'VPN' },
        status: 'open',
        deadline: '2099-01-01T00:00:00Z',
      });
      repo.completeCommand.mockImplementation(
        async (_id, _version, execute) => {
          await execute();
        },
      );
      await useCase.execute('m1');
      expect(interpreter.interpret).not.toHaveBeenCalled();
      if (type === 'confirm_draft') expect(gateway.confirm).toHaveBeenCalled();
      else expect(gateway.confirm).not.toHaveBeenCalled();
    },
  );
  it.each(['stale', 'inactive', 'transient'] as const)(
    'confirmação %s não vira sucesso falso',
    async (kind) => {
      const draftId = '00000000-0000-4000-8000-000000000001';
      repo.processingSnapshot.mockResolvedValue({
        ...snapshot,
        conversation: {
          ...snapshot.conversation,
          context:
            kind === 'inactive'
              ? {}
              : {
                  pendingDraft: {
                    id: draftId,
                  } as import('@nexo/shared').DraftPreview,
                },
        },
        messages: [
          {
            id: 'm1',
            conversation_id: 'c1',
            role: 'user',
            content: 'Confirmo',
            request_id: null,
            reply_to: null,
            trace: null,
            command: { type: 'confirm_draft', draftId },
          },
        ],
      });
      gateway.confirm.mockRejectedValue(
        kind === 'stale' ? new DraftConflictError() : new Error('503'),
      );
      repo.completeCommand.mockImplementation(
        async (_id, _version, execute) => {
          const result = await execute();
          expect(result.handoff).toBe(false);
        },
      );
      if (kind === 'transient')
        await expect(useCase.execute('m1')).rejects.toThrow('503');
      else await useCase.execute('m1');
      if (kind === 'inactive') expect(gateway.confirm).not.toHaveBeenCalled();
    },
  );
  it('consulta vazia de conhecimento não aciona ferramenta sem consulta válida', async () => {
    interpreter.interpret.mockResolvedValue({
      ...decide('knowledge'),
      query: '',
    });
    await useCase.execute('m1');
    expect(repo.complete.mock.calls[0]?.[4]).toBe(true);
  });
});

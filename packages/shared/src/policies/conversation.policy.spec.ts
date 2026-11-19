import { describe, expect, it } from '@jest/globals';
import {
  assertCanSend,
  nextState,
  type ConversationState,
} from './conversation.policy.js';
describe('controle determinístico da conversa', () => {
  it('aceita a trigésima mensagem e rejeita a próxima', () => {
    expect(() => assertCanSend('agent', 29)).not.toThrow();
    expect(() => assertCanSend('agent', 30)).toThrow('MESSAGE_LIMIT');
  });
  it.each(['waiting', 'human', 'closed'] as const)(
    'agent pausado em %s',
    (state) => expect(() => assertCanSend(state, 0)).toThrow('AGENT_PAUSED'),
  );
  it('handoff, claim, release e close seguem transições válidas', () => {
    expect(nextState('agent', 'handoff')).toBe('waiting');
    expect(nextState('waiting', 'claim')).toBe('human');
    expect(nextState('human', 'release')).toBe('agent');
    expect(nextState('human', 'close')).toBe('closed');
    expect(nextState('waiting', 'close')).toBe('closed');
  });
  it('nega todos os outros pares de estado/ação', () => {
    const valid = new Set([
      'agent:handoff',
      'waiting:claim',
      'human:release',
      'human:close',
      'waiting:close',
    ]);
    for (const state of [
      'agent',
      'waiting',
      'human',
      'closed',
    ] satisfies ConversationState[]) {
      for (const action of ['handoff', 'claim', 'release', 'close'] as const) {
        if (!valid.has(`${state}:${action}`))
          expect(() => nextState(state, action)).toThrow('INVALID_TRANSITION');
      }
    }
  });
});

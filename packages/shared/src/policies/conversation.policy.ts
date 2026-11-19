export type ConversationState = 'agent' | 'waiting' | 'human' | 'closed';
export function assertCanSend(state: ConversationState, count: number): void {
  if (state !== 'agent') throw new Error('AGENT_PAUSED');
  if (count >= 30) throw new Error('MESSAGE_LIMIT');
}
export function nextState(
  state: ConversationState,
  action: 'handoff' | 'claim' | 'release' | 'close',
): ConversationState {
  if (action === 'handoff' && state === 'agent') return 'waiting';
  if (action === 'claim' && state === 'waiting') return 'human';
  if (action === 'release' && state === 'human') return 'agent';
  if (action === 'close' && (state === 'human' || state === 'waiting'))
    return 'closed';
  throw new Error('INVALID_TRANSITION');
}

export interface OutboxStats {
  pending: number;
  awaiting: number;
  replayPending: number;
  completed: number;
  canceled: number;
}
export abstract class OperacoesRepository {
  abstract stats(): Promise<OutboxStats>;
  abstract retry(
    messageId: string,
    actorId: string,
    requestId: string,
  ): Promise<{ messageId: string; requestId: string; status: 'requested' }>;
}
export interface QueueSnapshot {
  counts: Record<string, number>;
  failed: { id: string; attemptsMade: number; finishedOn: number | null }[];
}
export abstract class QueueInspector {
  abstract inspect(): Promise<QueueSnapshot | null>;
}

import type {
  Principal,
  TicketDraft,
  DraftPreview,
  Priority,
  TicketAction,
  TicketActionResult,
} from '@nexo/shared';
export interface Article {
  id: string;
  title: string;
  content: string;
  tags: string[];
}
export interface TicketCard {
  id: string;
  draft: Partial<TicketDraft> & { title: string };
  priority?: Priority;
  status: string;
  deadline: string;
}
export abstract class ChamadosGateway {
  abstract operate(
    principal: Principal,
    ticketId: string,
    action: TicketAction,
  ): Promise<TicketActionResult>;
  abstract prepare(
    principal: Principal,
    payload: TicketDraft,
  ): Promise<DraftPreview>;
  abstract confirm(principal: Principal, draftId: string): Promise<TicketCard>;
  abstract articles(principal: Principal, query: string): Promise<Article[]>;
  abstract tickets(principal: Principal): Promise<TicketCard[]>;
}

export class DraftConflictError extends Error {}

export class ChamadoNotFoundError extends Error {}
export class ChamadosUnavailableError extends Error {}

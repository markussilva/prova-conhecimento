import type {
  TicketDraft,
  Pagination,
  TicketAction,
  TicketActionResult,
  Principal,
} from '@nexo/shared';
import type { StoredDraft, Ticket } from '../entities/chamado.entity.js';
export abstract class ChamadoRepository {
  abstract operate(
    ownerId: string,
    ticketId: string,
    scope: NonNullable<Principal['attendance']>,
    action: TicketAction,
  ): Promise<TicketActionResult>;
  abstract history(ownerId: string, ticketId: string): Promise<unknown[]>;
  abstract list(ownerId: string, page?: Pagination): Promise<Ticket[]>;
  abstract prepare(ownerId: string, payload: TicketDraft): Promise<StoredDraft>;
  abstract confirm(ownerId: string, draftId: string): Promise<Ticket>;
}

import { Inject, Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import {
  readEnvironment,
  ticketDraftSchema,
  draftPreviewSchema,
  type TicketDraft,
  type Principal,
  type TicketAction,
} from '@nexo/shared';
import { z } from 'zod';
import {
  ChamadosGateway,
  DraftConflictError,
  ChamadoNotFoundError,
  ChamadosUnavailableError,
} from '../../domain/chamados.gateway.js';
const articleSchema = z.array(
  z.object({
    id: z.string(),
    title: z.string(),
    content: z.string(),
    tags: z.array(z.string()),
  }),
);
const ticketSchema = z.array(
  z.object({
    id: z.string().uuid(),
    draft: ticketDraftSchema,
    priority: z.enum(['critical', 'high', 'medium', 'low']),
    status: z.string(),
    deadline: z.string().datetime(),
  }),
);
@Injectable()
export class HttpChamadosGateway extends ChamadosGateway {
  constructor(@Inject(JwtService) private readonly jwt: JwtService) {
    super();
  }
  private async get(
    principal: Principal,
    path: string,
    body?: unknown,
  ): Promise<unknown> {
    // Identidade delegada vem do proprietário persistido, nunca do texto do modelo.
    const token = await this.jwt.signAsync(principal, { expiresIn: '1m' });
    let response: Response;
    try {
      response = await fetch(
        `${readEnvironment().CHAMADOS_API_URL}/api/v1/${path}`,
        {
          method: body === undefined ? 'GET' : 'POST',
          ...(body === undefined ? {} : { body: JSON.stringify(body) }),
          headers: {
            'Content-Type': 'application/json',
            authorization: `Bearer ${token}`,
          },
          signal: AbortSignal.timeout(5000),
        },
      );
    } catch {
      throw new ChamadosUnavailableError();
    }
    if (!response.ok) {
      if (response.status === 404) throw new ChamadoNotFoundError();
      if (response.status >= 500) throw new ChamadosUnavailableError();
      if (response.status === 409) throw new DraftConflictError();
      throw new Error(`CHAMADOS_HTTP_${response.status}`);
    }
    return response.json();
  }
  async operate(principal: Principal, ticketId: string, action: TicketAction) {
    const schema = z.object({
      actionId: z.string().uuid(),
      ticketId: z.string().uuid(),
      status: z.enum(['open', 'waiting', 'resolved']),
      version: z.number().int().positive(),
      deadline: z.string().datetime(),
    });
    return schema.parse(
      await this.get(
        principal,
        `tickets/${encodeURIComponent(ticketId)}/actions`,
        action,
      ),
    );
  }
  async prepare(principal: Principal, payload: TicketDraft) {
    return draftPreviewSchema.parse(
      await this.get(principal, 'tickets/drafts', payload),
    );
  }
  async confirm(principal: Principal, draftId: string) {
    return ticketSchema.element.parse(
      await this.get(
        principal,
        `tickets/drafts/${encodeURIComponent(draftId)}/confirm`,
        {},
      ),
    );
  }
  async articles(principal: Principal, query: string) {
    return articleSchema.parse(
      await this.get(principal, `knowledge?q=${encodeURIComponent(query)}`),
    );
  }
  async tickets(principal: Principal) {
    return ticketSchema.parse(await this.get(principal, 'tickets'));
  }
}

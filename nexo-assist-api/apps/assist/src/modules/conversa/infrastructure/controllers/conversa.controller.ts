import { paginationSchema } from '@nexo/shared';
import { ticketActionSchema } from '@nexo/shared';
import { OperarChamadoAtendimentoUseCase } from '../../application/usecases/operar-chamado-atendimento.usecase.js';
import { EnviarMensagemHumanaUseCase } from '../../application/usecases/enviar-mensagem-humana.usecase.js';
import { ConsultarChamadosAtendimentoUseCase } from '../../application/usecases/consultar-chamados-atendimento.usecase.js';
import { conversationCommandSchema } from '@nexo/shared';
import { EnviarComandoUseCase } from '../../application/usecases/enviar-comando.usecase.js';
import { timer, switchMap, map, distinctUntilChanged, takeUntil } from 'rxjs';
import {
  Body,
  Controller,
  Get,
  HttpCode,
  Inject,
  Param,
  Query,
  Post,
  Req,
  Sse,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard, type AuthenticatedRequest } from '@nexo/auth';
import { z } from 'zod';
import {
  parseInput,
  uuid,
  swaggerSchema,
} from '../../../../infrastructure/http/validation.js';
import { CriarConversaUseCase } from '../../application/usecases/criar-conversa.usecase.js';
import { ListarConversasUseCase } from '../../application/usecases/listar-conversas.usecase.js';
import { ConsultarConversaUseCase } from '../../application/usecases/consultar-conversa.usecase.js';
import { EnviarMensagemUseCase } from '../../application/usecases/enviar-mensagem.usecase.js';
import { TransicionarConversaUseCase } from '../../application/usecases/transicionar-conversa.usecase.js';
const messageSchema = z.object({
  requestId: z.string().uuid(),
  content: z.string().trim().min(1).max(4000),
});
const transitionSchema = z.object({
  action: z.enum(['handoff', 'claim', 'release', 'close']),
  summary: z.string().trim().min(1).max(2000).optional(),
});
@ApiTags('conversas')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('conversations')
export class ConversaController {
  constructor(
    @Inject(OperarChamadoAtendimentoUseCase)
    private readonly operateTicketCase: OperarChamadoAtendimentoUseCase,
    @Inject(EnviarMensagemHumanaUseCase)
    private readonly humanCase: EnviarMensagemHumanaUseCase,
    @Inject(ConsultarChamadosAtendimentoUseCase)
    private readonly attendanceTicketsCase: ConsultarChamadosAtendimentoUseCase,
    @Inject(EnviarComandoUseCase)
    private readonly commandCase: EnviarComandoUseCase,
    @Inject(CriarConversaUseCase)
    private readonly createCase: CriarConversaUseCase,
    @Inject(ListarConversasUseCase)
    private readonly listCase: ListarConversasUseCase,
    @Inject(ConsultarConversaUseCase)
    private readonly readCase: ConsultarConversaUseCase,
    @Inject(EnviarMensagemUseCase)
    private readonly sendCase: EnviarMensagemUseCase,
    @Inject(TransicionarConversaUseCase)
    private readonly transitionCase: TransicionarConversaUseCase,
  ) {}
  @ApiBody({
    schema: swaggerSchema(
      z.object({
        requestId: z.string().uuid(),
        command: conversationCommandSchema,
      }),
    ),
  })
  @Post(':id/commands')
  @HttpCode(202)
  command(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    const dto = parseInput(
      z.object({
        requestId: z.string().uuid(),
        command: conversationCommandSchema,
      }),
      body,
    );
    return this.commandCase.execute(
      uuid(id),
      req.user.sub,
      dto.requestId,
      dto.command,
    );
  }
  @Post() create(@Req() req: AuthenticatedRequest) {
    return this.createCase.execute(req.user.sub);
  }
  @Get() list(@Req() req: AuthenticatedRequest, @Query() query: unknown) {
    const filters = parseInput(
      z
        .object({
          state: z.enum(['agent', 'waiting', 'human', 'closed']).optional(),
          analystId: z.string().uuid().optional(),
        })
        .merge(paginationSchema),
      query,
    );
    return this.listCase.execute(req.user, filters);
  }
  @ApiBody({ schema: swaggerSchema(ticketActionSchema) })
  @Post(':id/tickets/:ticketId/actions')
  operateTicket(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Param('ticketId') ticketId: string,
    @Body() body: unknown,
  ) {
    return this.operateTicketCase.execute(
      uuid(id),
      uuid(ticketId),
      req.user,
      parseInput(ticketActionSchema, body),
    );
  }
  @Get(':id/tickets') tickets(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
  ) {
    return this.attendanceTicketsCase.execute(uuid(id), req.user);
  }
  @ApiBody({ schema: swaggerSchema(messageSchema) })
  @Post(':id/human-messages')
  human(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    const dto = parseInput(messageSchema, body);
    return this.humanCase.execute(
      uuid(id),
      req.user,
      dto.requestId,
      dto.content,
    );
  }
  @Sse(':id/events') events(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
  ) {
    const conversationId = uuid(id);
    return timer(0, 1000).pipe(
      switchMap(() => this.readCase.execute(conversationId, req.user)),
      map((snapshot) => JSON.stringify(snapshot)),
      distinctUntilChanged(),
      map((data) => ({ type: 'conversation', data })),
      takeUntil(timer(Math.max(0, req.authExpiresAt - Date.now()))),
    );
  }
  @Get(':id') read(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Query() query: unknown,
  ) {
    const page = parseInput(
      paginationSchema.extend({
        limit: paginationSchema.shape.limit.default(100),
      }),
      query,
    );
    return this.readCase.execute(uuid(id), req.user, page);
  }
  @ApiBody({ schema: swaggerSchema(messageSchema) })
  @Post(':id/messages')
  @HttpCode(202)
  send(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    const dto = parseInput(messageSchema, body);
    return this.sendCase.execute(
      uuid(id),
      req.user.sub,
      dto.requestId,
      dto.content,
    );
  }
  @ApiBody({ schema: swaggerSchema(transitionSchema) })
  @Post(':id/transitions')
  transition(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    const dto = parseInput(transitionSchema, body);
    return this.transitionCase.execute(
      uuid(id),
      req.user,
      dto.action,
      dto.summary,
    );
  }
}

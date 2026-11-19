import { OperarChamadoUseCase } from '../../application/usecases/operar-chamado.usecase.js';
import { ConsultarHistoricoChamadoUseCase } from '../../application/usecases/consultar-historico-chamado.usecase.js';
import {
  Body,
  Controller,
  Get,
  Inject,
  Param,
  Query,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiBody, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard, type AuthenticatedRequest } from '@nexo/auth';
import {
  paginationSchema,
  ticketDraftSchema,
  ticketActionSchema,
} from '@nexo/shared';
import { ListarChamadosUseCase } from '../../application/usecases/listar-chamados.usecase.js';
import { PrepararRascunhoUseCase } from '../../application/usecases/preparar-rascunho.usecase.js';
import { ConfirmarRascunhoUseCase } from '../../application/usecases/confirmar-rascunho.usecase.js';
import {
  parseInput,
  uuid,
  swaggerSchema,
} from '../../../../infrastructure/http/validation.js';
@ApiTags('chamados')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('tickets')
export class ChamadoController {
  constructor(
    @Inject(OperarChamadoUseCase)
    private readonly operationCase: OperarChamadoUseCase,
    @Inject(ConsultarHistoricoChamadoUseCase)
    private readonly historyCase: ConsultarHistoricoChamadoUseCase,
    @Inject(ListarChamadosUseCase)
    private readonly listUseCase: ListarChamadosUseCase,
    @Inject(PrepararRascunhoUseCase)
    private readonly prepareUseCase: PrepararRascunhoUseCase,
    @Inject(ConfirmarRascunhoUseCase)
    private readonly confirmUseCase: ConfirmarRascunhoUseCase,
  ) {}
  @Get(':id/actions') history(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
  ) {
    return this.historyCase.execute(req.user.sub, uuid(id));
  }
  @ApiBody({ schema: swaggerSchema(ticketActionSchema) })
  @Post(':id/actions')
  operate(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    return this.operationCase.execute(
      req.user,
      uuid(id),
      parseInput(ticketActionSchema, body),
    );
  }
  @Get() list(@Req() req: AuthenticatedRequest, @Query() query: unknown) {
    return this.listUseCase.execute(
      req.user.sub,
      parseInput(paginationSchema, query),
    );
  }
  @ApiBody({ schema: swaggerSchema(ticketDraftSchema) })
  @Post('drafts')
  prepare(@Req() req: AuthenticatedRequest, @Body() body: unknown) {
    return this.prepareUseCase.execute(
      req.user.sub,
      parseInput(ticketDraftSchema, body),
    );
  }
  @Post('drafts/:id/confirm') confirm(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
  ) {
    return this.confirmUseCase.execute(req.user.sub, uuid(id));
  }
}

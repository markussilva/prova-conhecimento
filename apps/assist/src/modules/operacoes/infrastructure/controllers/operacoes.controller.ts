import {
  Body,
  Controller,
  Get,
  HttpCode,
  Inject,
  Param,
  Post,
  Req,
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
import { ConsultarFilasUseCase } from '../../application/usecases/consultar-filas.usecase.js';
import { SolicitarReprocessamentoUseCase } from '../../application/usecases/solicitar-reprocessamento.usecase.js';
@ApiTags('operações')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('operations')
export class OperacoesController {
  constructor(
    @Inject(ConsultarFilasUseCase)
    private readonly metricsCase: ConsultarFilasUseCase,
    @Inject(SolicitarReprocessamentoUseCase)
    private readonly retryCase: SolicitarReprocessamentoUseCase,
  ) {}
  @Get('queues') metrics(@Req() req: AuthenticatedRequest) {
    return this.metricsCase.execute(req.user);
  }
  @ApiBody({
    schema: swaggerSchema(z.object({ requestId: z.string().uuid() })),
  })
  @Post('messages/:id/retry')
  @HttpCode(202)
  retry(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() body: unknown,
  ) {
    return this.retryCase.execute(
      req.user,
      uuid(id),
      parseInput(z.object({ requestId: z.string().uuid() }), body).requestId,
    );
  }
}

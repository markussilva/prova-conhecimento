import { Controller, Get, Inject, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '@nexo/auth';
import { z } from 'zod';
import { BuscarArtigosUseCase } from '../../application/usecases/buscar-artigos.usecase.js';
import { parseInput } from '../../../../infrastructure/http/validation.js';
@ApiTags('conhecimento')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('knowledge')
export class ConhecimentoController {
  constructor(
    @Inject(BuscarArtigosUseCase) private readonly search: BuscarArtigosUseCase,
  ) {}
  @Get() execute(@Query('q') q: unknown) {
    return this.search.execute(
      parseInput(z.string().trim().min(2).max(300), q),
    );
  }
}

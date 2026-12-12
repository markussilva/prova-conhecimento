import {
  Body,
  Controller,
  Get,
  Header,
  Inject,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard, type AuthenticatedRequest } from '@nexo/auth';
import { ApiBody, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import {
  parseInput,
  swaggerSchema,
} from '../../../../infrastructure/http/validation.js';
import { LoginDemoUseCase } from '../../application/usecases/login-demo.usecase.js';
import { ConsultarPerfilUseCase } from '../../application/usecases/consultar-perfil.usecase.js';
const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1).max(200),
});
@ApiTags('autenticação de demonstração')
@Controller('auth')
export class AutenticacaoController {
  constructor(
    @Inject(LoginDemoUseCase) private readonly loginCase: LoginDemoUseCase,
    @Inject(ConsultarPerfilUseCase)
    private readonly profileCase: ConsultarPerfilUseCase,
  ) {}
  @Get('me')
  @UseGuards(JwtAuthGuard)
  @Header('Cache-Control', 'no-store')
  profile(@Req() req: AuthenticatedRequest) {
    return this.profileCase.execute(req.user);
  }

  @ApiBody({ schema: swaggerSchema(loginSchema) })
  @Post('login')
  login(@Body() body: unknown) {
    return this.loginCase.execute(parseInput(loginSchema, body).email);
  }
}

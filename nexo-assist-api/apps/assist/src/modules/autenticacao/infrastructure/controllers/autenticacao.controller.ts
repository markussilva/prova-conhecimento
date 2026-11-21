import { Body, Controller, Inject, Post } from '@nestjs/common';
import { ApiBody, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import {
  parseInput,
  swaggerSchema,
} from '../../../../infrastructure/http/validation.js';
import { LoginDemoUseCase } from '../../application/usecases/login-demo.usecase.js';
const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1).max(200),
});
@ApiTags('autenticação de demonstração')
@Controller('auth')
export class AutenticacaoController {
  constructor(
    @Inject(LoginDemoUseCase) private readonly loginCase: LoginDemoUseCase,
  ) {}
  @ApiBody({ schema: swaggerSchema(loginSchema) })
  @Post('login')
  login(@Body() body: unknown) {
    return this.loginCase.execute(parseInput(loginSchema, body).email);
  }
}

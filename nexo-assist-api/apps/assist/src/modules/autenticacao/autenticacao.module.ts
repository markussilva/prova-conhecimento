import { Module } from '@nestjs/common';
import { AuthModule } from '@nexo/auth';
import { AutenticacaoController } from './infrastructure/controllers/autenticacao.controller.js';
import { LoginDemoUseCase } from './application/usecases/login-demo.usecase.js';
import { ConsultarPerfilUseCase } from './application/usecases/consultar-perfil.usecase.js';
@Module({
  imports: [AuthModule],
  controllers: [AutenticacaoController],
  providers: [LoginDemoUseCase, ConsultarPerfilUseCase],
})
export class AutenticacaoModule {}

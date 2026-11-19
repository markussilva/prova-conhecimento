import { OperacoesModule } from './modules/operacoes/operacoes.module.js';
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { databaseOptions } from './infrastructure/database/data-source.js';
import { ConversaModule } from './modules/conversa/conversa.module.js';
import { AutenticacaoModule } from './modules/autenticacao/autenticacao.module.js';
@Module({
  imports: [
    TypeOrmModule.forRootAsync({ useFactory: databaseOptions }),
    ConversaModule,
    OperacoesModule,
    AutenticacaoModule,
  ],
})
export class AppModule {}

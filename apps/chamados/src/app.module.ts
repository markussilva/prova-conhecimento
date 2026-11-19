import { APP_INTERCEPTOR } from '@nestjs/core';
import { LegacySimulationInterceptor } from './infrastructure/http/legacy-simulation.interceptor.js';
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { databaseOptions } from './infrastructure/database/data-source.js';
import { ChamadoModule } from './modules/chamado/chamado.module.js';
import { ConhecimentoModule } from './modules/conhecimento/conhecimento.module.js';
@Module({
  providers: [
    { provide: APP_INTERCEPTOR, useClass: LegacySimulationInterceptor },
  ],
  imports: [
    TypeOrmModule.forRootAsync({ useFactory: databaseOptions }),
    ChamadoModule,
    ConhecimentoModule,
  ],
})
export class AppModule {}

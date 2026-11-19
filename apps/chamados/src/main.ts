import 'reflect-metadata';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { NestFactory } from '@nestjs/core';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { readEnvironment } from '@nexo/shared';
import { AppModule } from './app.module.js';
const env = readEnvironment();
const app = await NestFactory.create<NestExpressApplication>(AppModule);
app.useBodyParser('json', { limit: '64kb' });
app.setGlobalPrefix('api/v1');
app.enableShutdownHooks();
const spec = SwaggerModule.createDocument(
  app,
  new DocumentBuilder()
    .setTitle('Nexo chamados')
    .setVersion('0.1.0')
    .addBearerAuth()
    .build(),
);
SwaggerModule.setup('docs', app, spec);
await app.listen(env.CHAMADOS_PORT, '127.0.0.1');

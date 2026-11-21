import {
  Injectable,
  ServiceUnavailableException,
  type NestInterceptor,
  type ExecutionContext,
  type CallHandler,
} from '@nestjs/common';
import { setTimeout as delay } from 'node:timers/promises';
import { readEnvironment } from '@nexo/shared';
@Injectable()
export class LegacySimulationInterceptor implements NestInterceptor {
  async intercept(_context: ExecutionContext, next: CallHandler) {
    const env = readEnvironment();
    if (env.LEGACY_SIMULATION === 'unavailable')
      throw new ServiceUnavailableException('LEGACY_SIMULATED_UNAVAILABLE');
    if (env.LEGACY_SIMULATION === 'delay') await delay(env.LEGACY_DELAY_MS);
    return next.handle();
  }
}

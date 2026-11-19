import 'reflect-metadata';
import { describe, expect, it } from '@jest/globals';
import { JwtService } from '@nestjs/jwt';
import type { ExecutionContext } from '@nestjs/common';
import {
  JwtAuthGuard,
  type AuthenticatedRequest,
  demoEmployees,
} from './index.js';
const secret = 'test-only-secret-with-at-least-32-characters';
const jwt = new JwtService({ secret });
function context(header: string) {
  const request = {
    headers: { authorization: header },
  } as AuthenticatedRequest;
  return {
    request,
    execution: {
      switchToHttp: () => ({ getRequest: () => request }),
    } as ExecutionContext,
  };
}
describe('fronteira de autenticação', () => {
  it('aceita apenas claims assinadas para o issuer e audience corretos', async () => {
    const token = await jwt.signAsync(demoEmployees[0]!, {
      algorithm: 'HS256',
      issuer: 'nexo-assist',
      audience: 'nexo',
      expiresIn: '1m',
    });
    const ctx = context(`Bearer ${token}`);
    expect(await new JwtAuthGuard(jwt).canActivate(ctx.execution)).toBe(true);
    expect(ctx.request.user.sub).toBe(demoEmployees[0]!.sub);
    expect(ctx.request.user.role).toBe('employee');
  });
  it.each(['', 'Basic abc', 'Bearer invalid'])(
    'rejeita credencial %s',
    async (header) => {
      await expect(
        new JwtAuthGuard(jwt).canActivate(context(header).execution),
      ).rejects.toThrow();
    },
  );
  it('não aceita token de outro serviço, expirado ou papel arbitrário', async () => {
    for (const options of [
      { issuer: 'other', audience: 'nexo', expiresIn: '1m' as const },
      { issuer: 'nexo-assist', audience: 'other', expiresIn: '1m' as const },
      { issuer: 'nexo-assist', audience: 'nexo', expiresIn: -1 },
    ]) {
      const token = await jwt.signAsync(demoEmployees[0]!, options);
      await expect(
        new JwtAuthGuard(jwt).canActivate(context(`Bearer ${token}`).execution),
      ).rejects.toThrow();
    }
    const token = await jwt.signAsync(
      { ...demoEmployees[0], role: 'admin' },
      { issuer: 'nexo-assist', audience: 'nexo' },
    );
    await expect(
      new JwtAuthGuard(jwt).canActivate(context(`Bearer ${token}`).execution),
    ).rejects.toThrow();
  });
  it('não aceita sessão sem expiração e preserva prazo para o stream', async () => {
    const noExpiry = await jwt.signAsync(demoEmployees[0]!, {
      issuer: 'nexo-assist',
      audience: 'nexo',
    });
    await expect(
      new JwtAuthGuard(jwt).canActivate(
        context(`Bearer ${noExpiry}`).execution,
      ),
    ).rejects.toThrow();
    const token = await jwt.signAsync(demoEmployees[0]!, {
      issuer: 'nexo-assist',
      audience: 'nexo',
      expiresIn: '1m',
    });
    const ctx = context(`Bearer ${token}`);
    await new JwtAuthGuard(jwt).canActivate(ctx.execution);
    expect(ctx.request.authExpiresAt).toBe(
      jwt.decode<{ exp: number }>(token).exp * 1000,
    );
  });
  it('limita a delegação assinada a uma ação POST no ticket autorizado', async () => {
    const ticketId = '00000000-0000-4000-8000-000000000020';
    const attendance = {
      ticketId,
      analystId: '00000000-0000-4000-8000-000000000010',
      conversationId: '00000000-0000-4000-8000-000000000030',
    };
    const token = await jwt.signAsync(
      { ...demoEmployees[0], attendance },
      { issuer: 'nexo-assist', audience: 'nexo', expiresIn: '1m' },
    );
    for (const valid of [true, false]) {
      const ctx = context(`Bearer ${token}`);
      ctx.request.method = valid ? 'POST' : 'GET';
      ctx.request.params = { id: ticketId };
      Object.defineProperty(ctx.request, 'path', {
        value: `/api/v1/tickets/${ticketId}/actions`,
      });
      if (valid) {
        expect(await new JwtAuthGuard(jwt).canActivate(ctx.execution)).toBe(
          true,
        );
        expect(ctx.request.user.attendance).toEqual(attendance);
      } else
        await expect(
          new JwtAuthGuard(jwt).canActivate(ctx.execution),
        ).rejects.toThrow();
    }
    const ctx = context(`Bearer ${token}`);
    ctx.request.method = 'POST';
    ctx.request.params = { id: 'another' };
    Object.defineProperty(ctx.request, 'path', {
      value: '/api/v1/conversations/another/messages',
    });
    await expect(
      new JwtAuthGuard(jwt).canActivate(ctx.execution),
    ).rejects.toThrow();
  });
});

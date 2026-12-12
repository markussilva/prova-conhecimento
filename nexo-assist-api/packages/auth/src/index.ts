import {
  CanActivate,
  ExecutionContext,
  Inject,
  Injectable,
  Module,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtModule, JwtService } from '@nestjs/jwt';
import {
  readEnvironment,
  attendanceScopeSchema,
  type Principal,
} from '@nexo/shared';
import type { Request } from 'express';
export interface AuthenticatedRequest extends Request {
  user: Principal;
  authExpiresAt: number;
}
@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(@Inject(JwtService) private readonly jwt: JwtService) {}
  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const [scheme, token] = (req.headers.authorization ?? '').split(' ');
    if (scheme !== 'Bearer' || !token) throw new UnauthorizedException();
    try {
      const claims = await this.jwt.verifyAsync<Principal & { exp: number }>(
        token,
        {
          algorithms: ['HS256'],
          issuer: 'nexo-assist',
          audience: 'nexo',
        },
      );
      if (
        !Number.isFinite(claims.exp) ||
        !claims.sub ||
        !claims.email ||
        !['employee', 'analyst'].includes(claims.role)
      )
        throw new Error('Invalid principal');
      const attendance = claims.attendance
        ? attendanceScopeSchema.parse(claims.attendance)
        : undefined;
      if (attendance && claims.role !== 'employee')
        throw new Error('Invalid delegation');
      if (
        attendance &&
        (req.method !== 'POST' ||
          req.params?.id !== attendance.ticketId ||
          !/\/tickets\/[^/]+\/actions\/?$/.test(req.path))
      )
        throw new Error('Delegation outside ticket action');
      req.authExpiresAt = claims.exp * 1000;
      req.user = {
        sub: claims.sub,
        email: claims.email,
        role: claims.role,
        ...(attendance ? { attendance } : {}),
      };
      return true;
    } catch {
      throw new UnauthorizedException();
    }
  }
}
@Module({
  imports: [
    JwtModule.registerAsync({
      useFactory: () => ({
        secret: readEnvironment().JWT_SECRET,
        signOptions: {
          algorithm: 'HS256',
          issuer: 'nexo-assist',
          audience: 'nexo',
          expiresIn: '8h',
        },
      }),
    }),
  ],
  providers: [JwtAuthGuard],
  exports: [JwtModule, JwtAuthGuard],
})
export class AuthModule {}
export const demoEmployees = [
  {
    sub: '00000000-0000-4000-8000-000000000001',
    email: 'ana@nexo.example',
    name: 'Ana Souza',
    role: 'employee',
  },
  {
    sub: '00000000-0000-4000-8000-000000000002',
    email: 'bruno@nexo.example',
    name: 'Bruno Tavares',
    role: 'employee',
  },
  {
    sub: '00000000-0000-4000-8000-000000000003',
    email: 'carla@nexo.example',
    name: 'Carla Mendes',
    role: 'employee',
  },
  {
    sub: '00000000-0000-4000-8000-000000000004',
    email: 'markus@nexo.example',
    name: 'Markus Silva',
    role: 'employee',
  },
] satisfies (Principal & { name: string })[];
// Analista não é emitido pelo login público: usar comando local explícito.
export const demoAnalyst: Principal = {
  sub: '00000000-0000-4000-8000-000000000010',
  email: 'suporte@nexo.example',
  role: 'analyst',
};

import { Injectable, UnauthorizedException } from '@nestjs/common';
import { demoEmployees, demoAnalyst } from '@nexo/auth';
import type { Principal } from '@nexo/shared';

@Injectable()
export class ConsultarPerfilUseCase {
  execute(principal: Principal): {
    id: string;
    name: string;
    email: string;
    role: Principal['role'];
  } {
    const user = [
      ...demoEmployees,
      { ...demoAnalyst, name: 'Equipe de suporte' },
    ].find((entry) => entry.sub === principal.sub);
    if (!user || user.email !== principal.email || user.role !== principal.role)
      throw new UnauthorizedException();
    return {
      id: user.sub,
      name: user.name,
      email: user.email,
      role: user.role,
    };
  }
}

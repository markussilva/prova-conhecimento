import {
  ForbiddenException,
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { demoEmployees } from '@nexo/auth';
import { readEnvironment } from '@nexo/shared';
@Injectable()
export class LoginDemoUseCase {
  constructor(@Inject(JwtService) private readonly jwt: JwtService) {}
  async execute(email: string): Promise<{ accessToken: string }> {
    if (readEnvironment().NODE_ENV === 'production')
      throw new ForbiddenException('Demo login disabled in production');
    const employee = demoEmployees.find((e) => e.email === email.toLowerCase());
    if (!employee) throw new UnauthorizedException();
    return {
      accessToken: await this.jwt.signAsync({
        sub: employee.sub,
        email: employee.email,
        role: employee.role,
      }),
    };
  }
}

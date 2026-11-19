import 'reflect-metadata';
import { JwtService } from '@nestjs/jwt';
import { demoAnalyst } from '@nexo/auth';
import { readEnvironment } from '@nexo/shared';
const env = readEnvironment();
if (env.NODE_ENV === 'production') throw new Error('Demo command disabled');
const jwt = new JwtService({ secret: env.JWT_SECRET });
console.log(
  await jwt.signAsync(demoAnalyst, {
    algorithm: 'HS256',
    issuer: 'nexo-assist',
    audience: 'nexo',
    expiresIn: '1h',
  }),
);

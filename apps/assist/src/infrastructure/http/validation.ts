import { BadRequestException } from '@nestjs/common';
import { z } from 'zod';
export function parseInput<T>(schema: z.ZodType<T>, value: unknown): T {
  const parsed = schema.safeParse(value);
  if (!parsed.success)
    throw new BadRequestException({
      message: 'Invalid input',
      errors: parsed.error.issues.map((i) => ({
        path: i.path,
        message: i.message,
      })),
    });
  return parsed.data;
}
export const uuid = (value: unknown) => parseInput(z.string().uuid(), value);

import type { OpenAPIObject } from '@nestjs/swagger';
type SchemaObject = NonNullable<
  NonNullable<OpenAPIObject['components']>['schemas']
>[string];
export function swaggerSchema(schema: z.ZodType): SchemaObject {
  return z.toJSONSchema(schema, { target: 'openapi-3.0' }) as SchemaObject;
}

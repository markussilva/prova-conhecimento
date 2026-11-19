import { TicketActions1795000002000 } from './migrations/1795000002000-ticket-actions.js';
import 'reflect-metadata';
import { DataSource } from 'typeorm';
import { readEnvironment } from '@nexo/shared';
import { InitialSchema1761600000000 } from './migrations/1761600000000-initial-schema.js';
export const databaseOptions = () => ({
  type: 'postgres' as const,
  url: readEnvironment().CHAMADOS_DATABASE_URL,
  synchronize: false,
  migrationsRun: false,
  entities: [],
  migrations: [InitialSchema1761600000000, TicketActions1795000002000],
  extra: { max: 10 },
});
export const createDataSource = () => new DataSource(databaseOptions());

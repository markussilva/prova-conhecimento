import { QueueRecovery1795000003000 } from './migrations/1795000003000-queue-recovery.js';
import { HumanMessages1795000001000 } from './migrations/1795000001000-human-messages.js';
import { ConversationWorkflow1795000000000 } from './migrations/1795000000000-conversation-workflow.js';
import 'reflect-metadata';
import { DataSource } from 'typeorm';
import { readEnvironment } from '@nexo/shared';
import { InitialSchema1761600000000 } from './migrations/1761600000000-initial-schema.js';
export const databaseOptions = () => ({
  type: 'postgres' as const,
  url: readEnvironment().ASSIST_DATABASE_URL,
  synchronize: false,
  migrationsRun: false,
  entities: [],
  migrations: [
    InitialSchema1761600000000,
    ConversationWorkflow1795000000000,
    HumanMessages1795000001000,
    QueueRecovery1795000003000,
  ],
  extra: { max: 10 },
});
export const createDataSource = () => new DataSource(databaseOptions());

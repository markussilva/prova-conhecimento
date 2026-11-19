import { createDataSource } from './data-source.js';
const ds = await createDataSource().initialize();
try {
  await ds.runMigrations({ transaction: 'all' });
} finally {
  await ds.destroy();
}

import { pathToFileURL } from 'node:url';
import { ensureSchema, closeDb, getDbMode } from './index.js';

export async function setupDatabase() {
  await ensureSchema();
  console.log(`[Sweety DB] Schema initialized successfully (mode: ${getDbMode()})`);
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  setupDatabase()
    .then(() => closeDb())
    .catch(async (err) => {
      console.error('[Sweety DB] Failed to initialize schema:', err);
      await closeDb();
      process.exit(1);
    });
}

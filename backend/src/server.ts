import { createApp } from './app.js';
import { env } from './config/env.js';
import { getDb } from './db/database.js';
import { seedDatabase } from './db/seed.js';

const db = getDb();
seedDatabase(db, false);

const app = createApp();
app.listen(env.port, () => {
  console.log(`VELO API listening on http://localhost:${env.port} (Demo Mode: ${env.demoMode})`);
});

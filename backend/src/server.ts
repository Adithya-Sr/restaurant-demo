import { createApp } from './app.js';
import { loadConfig } from './config.js';
import { Db } from './db.js';
import { isEmpty, seed } from './seed/seed.js';

const config = loadConfig();
const db = new Db(config.dbPath);
if (isEmpty(db)) {
  await seed(db, config.now());
  console.log('Seeded demo data.');
}

const server = createApp(db, config).listen(config.port, config.host, (error?: Error) => {
  if (error) {
    console.error(`Could not start the API: ${error.message}`);
    process.exit(1);
  }
  console.log(`API listening on http://${config.host}:${config.port}`);
});

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => {
    server.close(() => {
      db.close();
      process.exit(0);
    });
    server.closeIdleConnections();
  });
}

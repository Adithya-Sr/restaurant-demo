import { loadConfig } from '../config.js';
import { Db } from '../db.js';
import { clear, seed } from './seed.js';

const config = loadConfig();
const db = new Db(config.dbPath);
clear(db);
await seed(db, config.now());
db.close();
console.log('Demo data reset. All earlier accounts and orders were removed.');

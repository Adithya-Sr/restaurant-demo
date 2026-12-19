import path from 'node:path';
import { fileURLToPath } from 'node:url';

export interface Config {
  dbPath: string;
  host: string;
  port: number;
  cookieSecure: boolean;
  /** Time between the restaurant marking an order ready and the simulated pickup. */
  pickupDelayMs: number;
  /** Time between the simulated pickup and the simulated delivery. */
  deliveryDelayMs: number;
  /** Clock, replaceable in tests. */
  now: () => number;
}

function numberFromEnv(name: string, fallback: number): number {
  const raw = process.env[name];
  if (raw === undefined || raw.trim() === '') return fallback;
  const value = Number(raw);
  if (!Number.isFinite(value) || value < 0) throw new Error(`${name} must be a non-negative number, got "${raw}"`);
  return value;
}

export function loadConfig(): Config {
  const backendRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  return {
    dbPath: process.env.DB_PATH || path.join(backendRoot, 'data', 'app.db'),
    host: process.env.HOST || '127.0.0.1',
    port: numberFromEnv('PORT', 4000),
    cookieSecure: process.env.COOKIE_SECURE === 'true',
    pickupDelayMs: numberFromEnv('PICKUP_DELAY_SECONDS', 30) * 1000,
    deliveryDelayMs: numberFromEnv('DELIVERY_DELAY_SECONDS', 60) * 1000,
    now: Date.now,
  };
}

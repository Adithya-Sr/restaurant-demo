import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { createRequire } from 'node:module';
import { after, before, mock, test } from 'node:test';
import type { TestApp } from './helpers.js';

const writeError = new Error('cache write failed');
const set = mock.fn(async () => {
  throw writeError;
});

let app: TestApp;
before(async () => {
  // Replace the Redis client before the app, and so the cache service, is first loaded.
  const redis = createRequire(import.meta.url)('redis') as { createClient: unknown };
  redis.createClient = () => Object.assign(new EventEmitter(), { isReady: true, connect: async () => {}, get: async () => null, set });
  process.env.REDIS_URL = 'redis://cache.test';
  const { startTestApp } = await import('./helpers.js');
  app = await startTestApp();
});
after(() => app.stop());

test('a failed cache write is logged and the filter options are still served', async (t) => {
  const logged = t.mock.method(console, 'error', () => {});
  const response = await app.client().get('/meta');
  assert.equal(response.status, 200);
  assert.ok(response.body.cities.length > 0);
  assert.equal(set.mock.callCount(), 1);
  assert.deepEqual(logged.mock.calls.map((call) => call.arguments), [[writeError]]);
});

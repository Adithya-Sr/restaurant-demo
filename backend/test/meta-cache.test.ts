import assert from 'node:assert/strict';
import { after, before, mock, test } from 'node:test';
import { createClient } from 'redis';
import { startTestApp, type TestApp } from './helpers.js';

// A Redis client that is "ready" but whose writes fail, without a real Redis server.
const probe = createClient();
let clientProto = Object.getPrototypeOf(probe);
while (!Object.hasOwn(clientProto, 'connect')) clientProto = Object.getPrototypeOf(clientProto);
mock.method(clientProto, 'connect', async function (this: unknown) {
  return this;
});
mock.getter(clientProto, 'isReady', () => true);
mock.method(clientProto, '_executeCommand', async (command: unknown, parser: { redisArgs: unknown[] }) => {
  const name = String(parser?.redisArgs?.[0] ?? '').toUpperCase();
  if (name === 'SET') throw new Error('cache write failed');
  return null;
});

const unhandled: unknown[] = [];
const onUnhandled = (reason: unknown) => unhandled.push(reason);

let app: TestApp;
before(async () => {
  process.env.REDIS_URL = 'redis://127.0.0.1:1';
  process.on('unhandledRejection', onUnhandled);
  app = await startTestApp();
});
after(async () => {
  process.off('unhandledRejection', onUnhandled);
  delete process.env.REDIS_URL;
  mock.restoreAll();
  await app.stop();
});

test('nightshift: a failing cache write on /meta is handled instead of becoming an unhandled rejection', async () => {
  const errors = mock.method(console, 'error', () => {});
  try {
    const { status, body } = await app.client().get('/meta');
    assert.equal(status, 200);
    assert.ok(Array.isArray(body.cities));
    await new Promise((resolve) => setTimeout(resolve, 50));
  } finally {
    errors.mock.restore();
  }
  assert.deepEqual(unhandled, []);
  assert.ok(errors.mock.calls.some((call) => call.arguments.some((arg) => arg instanceof Error && arg.message === 'cache write failed')));
});

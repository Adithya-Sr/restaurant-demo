import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { startTestApp, type TestApp } from './helpers.js';

let app: TestApp;
before(async () => {
  app = await startTestApp();
});
after(() => app.stop());

test('nightshift: the order summary of a customer with no orders is all zeros', async () => {
  const { client } = await app.customer();

  const { status, body } = await client.get('/orders/summary');
  assert.equal(status, 200);
  assert.deepEqual(body.summary, { orders: 0, totalSpent: 0, totalSaved: 0 });
});

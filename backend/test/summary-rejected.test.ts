import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { placeOrder, startTestApp, type TestApp } from './helpers.js';

let app: TestApp;
before(async () => {
  app = await startTestApp();
});
after(() => app.stop());

test('nightshift: the order summary leaves out orders the restaurant rejected', async () => {
  const { client, addressId } = await app.customer();
  const owner = await app.login('owner1@example.com');
  const kept = (await placeOrder(client, addressId)).body.order;
  const rejected = (await placeOrder(client, addressId)).body.order;
  assert.equal((await owner.post(`/owner/orders/${rejected.id}/status`, { status: 'rejected' })).status, 200);

  const { status, body } = await client.get('/orders/summary');
  assert.equal(status, 200);
  assert.deepEqual(body.summary, { orders: 1, totalSpent: kept.total, totalSaved: 0 });
});

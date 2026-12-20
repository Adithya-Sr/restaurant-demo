import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { placeOrder, startTestApp, type TestApp } from './helpers.js';

let app: TestApp;
before(async () => {
  app = await startTestApp();
});
after(() => app.stop());

test('the order summary adds up orders and leaves out cancelled ones', async () => {
  const { client, addressId } = await app.customer();
  const first = (await placeOrder(client, addressId)).body.order;
  const second = (await placeOrder(client, addressId)).body.order;
  const cancelled = (await placeOrder(client, addressId)).body.order;
  await client.post(`/orders/${cancelled.id}/cancel`);

  const { status, body } = await client.get('/orders/summary');
  assert.equal(status, 200);
  assert.deepEqual(body.summary, { orders: 2, totalSpent: first.total + second.total, totalSaved: 0 });
});

test('the order summary needs a customer account', async () => {
  const owner = await app.login('owner1@example.com');
  assert.equal((await app.client().get('/orders/summary')).status, 401);
  assert.equal((await owner.get('/orders/summary')).status, 403);
});

import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { changeStatus, getOrder } from '../src/services/orders.js';
import { PICKUP, placeOrder, startTestApp, type TestApp } from './helpers.js';

let app: TestApp;
before(async () => {
  app = await startTestApp();
});
after(() => app.stop());

test('an order leaves for delivery as soon as pickup is due', async () => {
  const scope = { restaurantId: 1 };
  const { client, addressId } = await app.customer();
  const { order } = (await placeOrder(client, addressId)).body;
  for (const status of ['accepted', 'preparing', 'ready'] as const) changeStatus(app.db, app.config, scope, order.id, status);

  app.advance(PICKUP - 1);
  assert.equal(getOrder(app.db, app.config, scope, order.id).status, 'ready');
  app.advance(1);
  assert.equal(getOrder(app.db, app.config, scope, order.id).status, 'out_for_delivery');
});

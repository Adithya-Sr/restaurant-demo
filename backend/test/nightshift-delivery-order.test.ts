import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { changeStatus, getOrder } from '../src/services/orders.js';
import { PICKUP, placeOrder, startTestApp, type TestApp } from './helpers.js';

let app: TestApp;
before(async () => {
  app = await startTestApp();
});
after(() => app.stop());

test('nightshift: an order still in transit does not stop later orders from advancing', async () => {
  const scope = { restaurantId: 1 };
  const { client, addressId } = await app.customer();

  // Order A leaves for delivery and stays in transit.
  const a = (await placeOrder(client, addressId)).body.order;
  for (const status of ['accepted', 'preparing', 'ready'] as const) changeStatus(app.db, app.config, scope, a.id, status);
  app.advance(PICKUP + 1);
  assert.equal(getOrder(app.db, app.config, scope, a.id).status, 'out_for_delivery');

  // Order B comes after A and becomes due for pickup while A is still on its way.
  const b = (await placeOrder(client, addressId)).body.order;
  for (const status of ['accepted', 'preparing', 'ready'] as const) changeStatus(app.db, app.config, scope, b.id, status);
  app.advance(PICKUP + 1);

  assert.equal(getOrder(app.db, app.config, scope, a.id).status, 'out_for_delivery');
  assert.equal(getOrder(app.db, app.config, scope, b.id).status, 'out_for_delivery');
});

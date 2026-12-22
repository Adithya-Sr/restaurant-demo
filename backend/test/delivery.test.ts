import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { changeStatus, getOrder } from '../src/services/orders.js';
import { placeOrder, startTestApp, type TestApp } from './helpers.js';

let app: TestApp;
before(async () => {
  app = await startTestApp();
});
after(() => app.stop());

test('an order leaves for delivery as soon as pickup is due', async () => {
  // A controlled clock: polling real time with timers measures timer granularity, not the product.
  let clock = Date.now();
  const config = { ...app.config, now: () => clock, pickupDelayMs: 40 };
  const scope = { restaurantId: 1 };
  const { client, addressId } = await app.customer();
  const { order } = (await placeOrder(client, addressId)).body;
  for (const status of ['accepted', 'preparing', 'ready'] as const) changeStatus(app.db, config, scope, order.id, status);

  const readyAt = clock;
  clock = readyAt + config.pickupDelayMs - 1;
  assert.equal(getOrder(app.db, config, scope, order.id).status, 'ready', 'left before pickup was due');

  clock = readyAt + config.pickupDelayMs;
  const left = getOrder(app.db, config, scope, order.id);
  assert.equal(left.status, 'out_for_delivery', 'did not leave when pickup was due');
  assert.equal(left.events.find((event) => event.status === 'out_for_delivery')?.at, readyAt + config.pickupDelayMs);
});

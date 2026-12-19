import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { setTimeout as sleep } from 'node:timers/promises';
import { changeStatus, getOrder } from '../src/services/orders.js';
import { placeOrder, startTestApp, type TestApp } from './helpers.js';

let app: TestApp;
before(async () => {
  app = await startTestApp();
});
after(() => app.stop());

test('an order leaves for delivery as soon as pickup is due', async () => {
  const config = { ...app.config, now: Date.now, pickupDelayMs: 40 };
  const scope = { restaurantId: 1 };
  const { client, addressId } = await app.customer();
  const { order } = (await placeOrder(client, addressId)).body;
  for (const status of ['accepted', 'preparing', 'ready'] as const) changeStatus(app.db, config, scope, order.id, status);

  const readyAt = Date.now();
  while (getOrder(app.db, config, scope, order.id).status === 'ready') await sleep(5);
  const late = Date.now() - readyAt - config.pickupDelayMs;
  assert.ok(late <= 5, `left ${late} ms late`);
});

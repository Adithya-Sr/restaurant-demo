import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { startTestApp, type TestApp } from './helpers.js';

let app: TestApp;
before(async () => {
  app = await startTestApp();
});
after(() => app.stop());

test('nightshift: an owner can set the delivery fee and minimum order to 0', async () => {
  const owner = await app.login('owner1@example.com');
  const set = await owner.patch('/owner/restaurant', { deliveryFee: 4000, minOrder: 20000 });
  assert.equal(set.status, 200);
  assert.equal(set.body.restaurant.deliveryFee, 4000);
  assert.equal(set.body.restaurant.minOrder, 20000);

  const freeDelivery = await owner.patch('/owner/restaurant', { deliveryFee: 0 });
  assert.equal(freeDelivery.status, 200);
  assert.equal(freeDelivery.body.restaurant.deliveryFee, 0);
  assert.equal(freeDelivery.body.restaurant.minOrder, 20000);

  const noMinimum = await owner.patch('/owner/restaurant', { minOrder: 0 });
  assert.equal(noMinimum.status, 200);
  assert.equal(noMinimum.body.restaurant.minOrder, 0);
  assert.equal((await owner.get('/owner/restaurant')).body.restaurant.deliveryFee, 0);
});

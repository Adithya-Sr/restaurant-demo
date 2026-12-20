import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { Db } from '../src/db.js';
import { buildQuote } from '../src/services/pricing.js';
import { getOrder } from '../src/services/orders.js';
import { DELIVERY, PICKUP, placeOrder, startTestApp, type TestApp } from './helpers.js';

let app: TestApp;
before(async () => {
  app = await startTestApp();
});
after(() => app.stop());

const menuOf = async (restaurantId: number) => (await app.client().get(`/restaurants/${restaurantId}`)).body.menu;

test('the server works out every total', async () => {
  const menu = await menuOf(1); // ₹95 and ₹120
  const quote = async (coupon = '', quantity = 2) =>
    (await app.client().post('/orders/quote', { restaurantId: 1, items: [{ menuItemId: menu[0].id, quantity }, { menuItemId: menu[1].id, quantity: 1, price: 1 }], coupon })).body.quote;

  const plain = await quote();
  assert.deepEqual(
    [plain.subtotal, plain.deliveryFee, plain.platformFee, plain.tax, plain.discount, plain.total],
    [31000, 2500, 600, 1550, 0, 35650],
  );
  const half = await quote('tasty50');
  assert.deepEqual([half.discount, half.tax, half.total, half.coupon], [10000, 1050, 24150 + 1000, 'TASTY50'].map((v, i) => (i === 2 ? 31000 + 2500 + 600 + 1050 - 10000 : v)));
  const free = await quote('FREEDEL');
  assert.deepEqual([free.discount, free.tax, free.total], [2500, 1550, 33150]);
  assert.equal((await quote('FLAT75', 5)).discount, 7500);
  assert.equal((await quote('FLAT75')).issues[0].code, 'INVALID_COUPON');
  assert.equal((await quote('BOGUS')).issues[0].code, 'INVALID_COUPON');
});

test('bad carts are rejected', async () => {
  const [item] = await menuOf(1);
  const post = (items: unknown) => app.client().post('/orders/quote', { restaurantId: 1, items });
  assert.equal((await post([])).status, 400);
  for (const quantity of [0, -1, 1.5, 21, '2']) assert.equal((await post([{ menuItemId: item.id, quantity }])).status, 400, String(quantity));
  assert.equal((await post([{ menuItemId: item.id, quantity: 1 }, { menuItemId: item.id, quantity: 1 }])).status, 400);

  const [other] = await menuOf(2);
  assert.equal((await post([{ menuItemId: other.id, quantity: 1 }])).body.quote.issues[0].code, 'ITEM_UNAVAILABLE');
  assert.equal((await post([{ menuItemId: item.id, quantity: 1 }])).body.quote.issues[0].code, 'BELOW_MINIMUM');
});

test('a repeated submission returns the same order', async () => {
  const { client, addressId } = await app.customer();
  const idempotencyKey = 'same-key-for-both';
  const [first, second] = await Promise.all([placeOrder(client, addressId, { idempotencyKey }), placeOrder(client, addressId, { idempotencyKey })]);
  assert.deepEqual([first.status, second.status].sort(), [200, 201]);
  assert.equal(first.body.order.id, second.body.order.id);
  assert.equal((await client.get('/orders')).body.items.length, 1);
});

test('every payment method records a single placed event', async () => {
  const { client, addressId } = await app.customer();
  for (const paymentMethod of ['cod', 'demo']) {
    const { status, body } = await placeOrder(client, addressId, { paymentMethod });
    assert.equal(status, 201, paymentMethod);
    assert.equal(body.order.paymentMethod, paymentMethod);
    assert.deepEqual(body.order.events, [{ status: 'placed', at: body.order.createdAt }], paymentMethod);
  }
});

test('orders are refused when something changed before checkout', async () => {
  const { client, addressId } = await app.customer();
  const owner = await app.login('owner1@example.com');
  const [item] = await menuOf(1);

  assert.equal((await placeOrder(client, addressId, { expectedTotal: 1 })).body.error.code, 'PRICE_CHANGED');

  await owner.patch('/owner/restaurant', { isOpen: false });
  assert.equal((await placeOrder(client, addressId)).body.error.code, 'RESTAURANT_CLOSED');
  await owner.patch('/owner/restaurant', { isOpen: true });

  await owner.patch(`/owner/menu/${item.id}`, { isAvailable: false });
  const unavailable = await placeOrder(client, addressId);
  assert.equal(unavailable.status, 409);
  assert.equal(unavailable.body.error.code, 'ITEM_UNAVAILABLE');
  await owner.patch(`/owner/menu/${item.id}`, { isAvailable: true });

  const mumbai = await app.customer('Mumbai');
  assert.equal((await placeOrder(mumbai.client, mumbai.addressId)).body.error.code, 'ADDRESS_CITY');
  assert.equal((await placeOrder(client, mumbai.addressId)).status, 404, "another customer's address");
  assert.equal((await client.get('/orders')).body.items.length, 0);
});

test('an order goes from placed to reviewed', async () => {
  const { client, addressId } = await app.customer();
  const owner = await app.login('owner1@example.com');
  const { order } = (await placeOrder(client, addressId)).body;
  const move = (status: string) => owner.post(`/owner/orders/${order.id}/status`, { status });
  const status = async () => (await client.get(`/orders/${order.id}`)).body.order.status;

  assert.equal((await move('ready')).status, 409, 'steps cannot be skipped');
  for (const next of ['accepted', 'preparing', 'ready']) assert.equal((await move(next)).body.order.status, next);
  assert.equal((await move('accepted')).status, 409, 'steps cannot be undone');
  assert.equal((await move('delivered')).status, 400, 'owners cannot mark delivery');
  assert.equal((await client.post(`/orders/${order.id}/review`, { rating: 5 })).status, 409, 'not delivered yet');

  app.advance(PICKUP - 1);
  assert.equal(await status(), 'ready');
  app.advance(1);
  assert.equal(await status(), 'out_for_delivery');
  app.advance(DELIVERY);
  assert.equal(await status(), 'delivered');

  const before = (await client.get('/restaurants/1')).body.restaurant.ratingCount;
  assert.equal((await client.post(`/orders/${order.id}/review`, { rating: 6 })).status, 400);
  assert.equal((await client.post(`/orders/${order.id}/review`, { rating: 4, comment: 'Lovely' })).status, 201);
  assert.equal((await client.post(`/orders/${order.id}/review`, { rating: 4 })).status, 409);
  assert.equal((await client.get('/restaurants/1')).body.restaurant.ratingCount, before + 1);
  assert.equal((await client.get('/restaurants/1/reviews')).body.items[0].comment, 'Lovely');
});

test('delivery catches up from stored times after a restart', async () => {
  const { client, addressId } = await app.customer();
  const owner = await app.login('owner1@example.com');
  const { order } = (await placeOrder(client, addressId)).body;
  for (const status of ['accepted', 'preparing', 'ready']) await owner.post(`/owner/orders/${order.id}/status`, { status });

  app.advance(PICKUP + DELIVERY + 60 * 60 * 1000);
  const reopened = new Db(app.config.dbPath);
  try {
    const result = getOrder(reopened, app.config, { restaurantId: 1 }, order.id);
    const at = Object.fromEntries(result.events.map((event) => [event.status, event.at]));
    assert.equal(result.status, 'delivered');
    assert.equal(at.out_for_delivery! - at.ready!, PICKUP);
    assert.equal(at.delivered! - at.out_for_delivery!, DELIVERY);
  } finally {
    reopened.close();
  }
});

test('only one of a competing cancel and accept succeeds', async () => {
  const { client, addressId } = await app.customer();
  const owner = await app.login('owner1@example.com');
  const { order } = (await placeOrder(client, addressId)).body;
  const [cancel, accept] = await Promise.all([client.post(`/orders/${order.id}/cancel`), owner.post(`/owner/orders/${order.id}/status`, { status: 'accepted' })]);
  assert.deepEqual([cancel.status, accept.status].sort(), [200, 409]);
  assert.equal((await client.get(`/orders/${order.id}`)).body.order.events.length, 2);
});

test('past orders keep their details when the menu and address change', async () => {
  const { client, addressId } = await app.customer('Mumbai');
  const owner = await app.login('owner2@example.com');
  const [item] = await menuOf(2);
  const cart = { restaurantId: 2, items: [{ menuItemId: item.id, quantity: 1 }], coupon: '' };
  const total = buildQuote(app.db, cart).total;
  const { order } = (await client.post('/orders', { ...cart, addressId, paymentMethod: 'demo', idempotencyKey: 'history-check', expectedTotal: total })).body;

  assert.equal((await owner.delete(`/owner/menu/${item.id}`)).status, 204);
  assert.equal((await client.delete(`/addresses/${addressId}`)).status, 204);
  const later = (await client.get(`/orders/${order.id}`)).body.order;
  assert.deepEqual(later.items, [{ ...order.items[0], menuItemId: null }]);
  assert.deepEqual(later.address, order.address);
  assert.equal(later.total, total);
});

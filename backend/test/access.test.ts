import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { startOfIndianDay } from '../src/routes/owner.js';
import { placeOrder, startTestApp, type TestApp } from './helpers.js';

let app: TestApp;
before(async () => {
  app = await startTestApp();
});
after(() => app.stop());

test('signed-out visitors and the wrong role are turned away', async () => {
  const { client } = await app.customer();
  const owner = await app.login('owner1@example.com');
  for (const url of ['/orders', '/addresses', '/favourites', '/owner/orders', '/owner/stats']) {
    assert.equal((await app.client().get(url)).status, 401, url);
  }
  for (const url of ['/owner/restaurant', '/owner/menu', '/owner/orders', '/owner/stats']) assert.equal((await client.get(url)).status, 403, url);
  for (const url of ['/orders', '/addresses', '/favourites']) assert.equal((await owner.get(url)).status, 403, url);
});

test("customers cannot reach each other's orders or addresses", async () => {
  const alice = await app.customer();
  const bob = await app.customer();
  const { order } = (await placeOrder(alice.client, alice.addressId)).body;
  assert.equal((await bob.client.get(`/orders/${order.id}`)).status, 404);
  assert.equal((await bob.client.post(`/orders/${order.id}/cancel`)).status, 404);
  assert.equal((await bob.client.post(`/orders/${order.id}/review`, { rating: 1 })).status, 404);
  const edit = { label: 'X', line1: 'X', city: 'Delhi', pincode: '110001' };
  assert.equal((await bob.client.put(`/addresses/${alice.addressId}`, edit)).status, 404);
  assert.equal((await bob.client.delete(`/addresses/${alice.addressId}`)).status, 404);
  assert.equal((await alice.client.get(`/orders/${order.id}`)).body.order.status, 'placed');
});

test('addresses can be filtered by city, and the filter cannot inject SQL', async () => {
  const { client, addressId } = await app.customer();
  const delhi = (await client.post('/addresses', { label: 'Work', line1: '2 New Road', city: 'Delhi', pincode: '110001' })).body.address;
  const ids = async (query: string) => (await client.get(`/addresses${query}`)).body.items.map((a: { id: number }) => a.id);
  assert.deepEqual(await ids(''), [addressId, delhi.id]);
  assert.deepEqual(await ids('?city='), [addressId, delhi.id]);
  assert.deepEqual(await ids('?city=Delhi'), [delhi.id]);

  const injection = "x' UNION SELECT id, email, password_hash, name, phone, role, '' FROM users --";
  for (const query of [`city=${encodeURIComponent(injection)}`, "city=O'Brien", 'city=Delhi&city=Delhi']) {
    const refused = await client.get(`/addresses?${query}`);
    assert.equal(refused.status, 400, query);
    assert.equal(refused.body.items, undefined, query);
  }
});

test("owners cannot reach another restaurant's orders or menu", async () => {
  const { client, addressId } = await app.customer();
  const { order } = (await placeOrder(client, addressId)).body;
  const rival = await app.login('owner2@example.com');
  const menu = (await client.get('/restaurants/1')).body.menu;
  assert.equal((await rival.post(`/owner/orders/${order.id}/status`, { status: 'accepted' })).status, 404);
  assert.equal((await rival.patch(`/owner/menu/${menu[0].id}`, { price: 100 })).status, 404);
  assert.equal((await rival.delete(`/owner/menu/${menu[0].id}`)).status, 404);
  assert.ok(!(await rival.get('/owner/orders')).body.items.some((o: { id: number }) => o.id === order.id));
});

test('owners manage their menu, and partial edits leave other fields alone', async () => {
  const owner = await app.login('owner3@example.com');
  const created = await owner.post('/owner/menu', { category: 'Bowls', name: 'Test Bowl', price: 19900, isVeg: true });
  assert.equal(created.status, 201);
  const id = created.body.item.id;
  const updated = await owner.patch(`/owner/menu/${id}`, { price: 24900 });
  assert.deepEqual(updated.body.item, { ...created.body.item, price: 24900 });
  assert.equal((await owner.patch(`/owner/menu/${id}`, { price: 99.5 })).status, 400);
  assert.equal((await owner.patch(`/owner/menu/${id}`, { imageUrl: 'https://evil.example/x.png' })).status, 400);
  assert.equal((await owner.delete(`/owner/menu/${id}`)).status, 204);
  assert.equal((await owner.get(`/owner/menu/${id}`)).status, 404);
});

test('stats count only orders the restaurant took on as revenue', async () => {
  const { client, addressId } = await app.customer();
  const owner = await app.login('owner1@example.com');
  const before = (await owner.get('/owner/stats')).body.stats;
  const first = (await placeOrder(client, addressId)).body.order;
  const second = (await placeOrder(client, addressId)).body.order;
  await owner.post(`/owner/orders/${first.id}/status`, { status: 'accepted' });
  await owner.post(`/owner/orders/${second.id}/status`, { status: 'rejected' });
  const stats = (await owner.get('/owner/stats')).body.stats;
  assert.equal(stats.ordersToday, before.ordersToday + 2);
  assert.equal(stats.revenueToday, before.revenueToday + first.subtotal);
  assert.equal(stats.inProgress, before.inProgress + 1);
});

test('the business day starts at midnight in India', () => {
  const at = (iso: string) => startOfIndianDay(Date.parse(iso));
  assert.equal(at('2026-01-02T00:00:00+05:30'), Date.parse('2026-01-02T00:00:00+05:30'));
  assert.equal(at('2026-01-01T23:59:59+05:30'), Date.parse('2026-01-01T00:00:00+05:30'));
});

test('favourites and addresses can be added, changed and removed', async () => {
  const { client, addressId } = await app.customer();
  assert.equal((await client.put('/favourites/2')).status, 204);
  assert.equal((await client.put('/favourites/2')).status, 204);
  assert.equal((await client.put('/favourites/999')).status, 404);
  assert.deepEqual((await client.get('/favourites')).body.items.map((r: { id: number }) => r.id), [2]);
  await client.delete('/favourites/2');
  assert.equal((await client.get('/favourites')).body.items.length, 0);

  const edited = await client.put(`/addresses/${addressId}`, { label: 'Work', line1: '2 New Road', city: 'Delhi', pincode: '110001' });
  assert.equal(edited.body.address.state, 'Delhi');
  assert.equal((await client.post('/addresses', { label: 'X', line1: 'Y', city: 'Delhi', pincode: '012345' })).status, 400);
});

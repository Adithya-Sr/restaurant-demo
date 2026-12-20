import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { DEMO_CUSTOMER } from '../src/seed/seed.js';
import { startTestApp, type TestApp } from './helpers.js';

let app: TestApp;
before(async () => {
  app = await startTestApp();
});
after(() => app.stop());

test('register signs the user in, and logout ends the session', async () => {
  const client = app.client();
  const registered = await client.post('/auth/register', { name: 'Asha', email: 'Asha@Example.com ', phone: '+91 98765 43210', password: 'password123' });
  assert.equal(registered.status, 201);
  assert.deepEqual({ email: registered.body.user.email, phone: registered.body.user.phone, role: registered.body.user.role }, { email: 'asha@example.com', phone: '9876543210', role: 'customer' });
  assert.equal(registered.body.user.password_hash, undefined);
  assert.match(registered.headers.get('set-cookie')!, /HttpOnly; SameSite=Lax/);

  assert.equal((await client.get('/auth/me')).status, 200);
  assert.equal((await client.post('/auth/logout')).status, 204);
  assert.equal((await client.get('/auth/me')).status, 401);
});

test('registration rejects bad fields, duplicates and role escalation', async () => {
  const bad = await app.client().post('/auth/register', { name: '', email: 'nope', phone: '123', password: 'short' });
  assert.equal(bad.status, 400);
  assert.deepEqual(Object.keys(bad.body.error.fields).sort(), ['email', 'name', 'password', 'phone']);

  const duplicate = await app.client().post('/auth/register', { name: 'X', email: DEMO_CUSTOMER.toUpperCase(), phone: '9876543210', password: 'password123' });
  assert.equal(duplicate.status, 409);

  const sneaky = await app.client().post('/auth/register', { name: 'X', email: 'sneaky@example.com', phone: '9876543210', password: 'password123', role: 'owner' });
  assert.equal(sneaky.body.user.role, 'customer');
});

test('login gives the same error for a wrong password and an unknown email', async () => {
  const wrong = await app.client().post('/auth/login', { email: DEMO_CUSTOMER, password: 'wrong' });
  const unknown = await app.client().post('/auth/login', { email: 'nobody@example.com', password: 'wrong' });
  assert.equal(wrong.status, 401);
  assert.deepEqual(wrong.body, unknown.body);
});

test('sessions expire', async () => {
  const client = await app.login(DEMO_CUSTOMER);
  app.advance(15 * 24 * 60 * 60 * 1000);
  assert.equal((await client.get('/auth/me')).status, 401);
});

test('unreadable requests and unknown routes use the shared error shape', async () => {
  const malformed = await app.client().post('/auth/login', '{oops');
  assert.equal(malformed.status, 400);
  assert.equal(malformed.body.error.code, 'BAD_REQUEST');
  const missingBody = await app.client().post('/auth/login');
  assert.equal(missingBody.status, 400);
  assert.equal(missingBody.body.error.code, 'VALIDATION');
  for (const url of ['/nope', '/restaurants/abc', '/restaurants/9999', '/restaurants/1.5']) {
    const response = await app.client().get(url);
    assert.equal(response.status, 404, url);
    assert.equal(response.body.error.code, 'NOT_FOUND', url);
  }
});

test('restaurants can be filtered, searched, sorted and paged', async () => {
  const list = async (query: string) => (await app.client().get(`/restaurants?${query}`)).body;
  assert.equal((await list('')).total, 4);
  assert.equal((await list('page=2')).items.length, 0);

  const delhi = await list('city=Delhi');
  assert.equal(delhi.total, 1);
  assert.ok(delhi.items.every((r: { city: string }) => r.city === 'Delhi'));

  assert.deepEqual((await list('search=margherita')).items.map((r: { name: string }) => r.name), ['Marine Slice Pizzeria']);
  assert.equal((await list('search=%25')).total, 0, 'a literal % is not a wildcard');
  assert.deepEqual((await list('cuisine=Biryani')).items.map((r: { name: string }) => r.name), ["Nawab's Biryani"]);
  assert.ok((await list('veg=true')).items.every((r: { pureVeg: boolean }) => r.pureVeg));

  const ratings = (await list('sort=rating')).items.map((r: { rating: number }) => r.rating);
  assert.deepEqual(ratings, [...ratings].sort((a: number, b: number) => b - a));

  assert.equal((await app.client().get('/restaurants?city=Paris')).status, 400);
  assert.equal((await app.client().get('/restaurants?page=0')).status, 400);
});

test('restaurant detail includes the menu and reviews', async () => {
  const detail = await app.client().get('/restaurants/1');
  assert.equal(detail.body.restaurant.name, 'Dosa Darbar');
  assert.equal(detail.body.menu.length, 4);
  const reviews = await app.client().get('/restaurants/1/reviews');
  assert.equal(reviews.body.total, 3);
});

test('share links only redirect within the app', async () => {
  const share = async (next?: string) => {
    const query = next === undefined ? '' : `?next=${encodeURIComponent(next)}`;
    const response = await fetch(`${app.base}/api/restaurants/1/share${query}`, { redirect: 'manual' });
    assert.equal(response.status, 302, next);
    return response.headers.get('location');
  };
  assert.equal(await share(), '/restaurants/1');
  assert.equal(await share('/restaurants/2?tab=menu#top'), '/restaurants/2?tab=menu#top');
  for (const next of ['https://evil.example/login', '//evil.example', '/\\evil.example', '/\t/evil.example', '/.//evil.example', '/x/..//evil.example', '//[', 'javascript:alert(1)']) {
    assert.equal(await share(next), '/restaurants/1', next);
  }
});

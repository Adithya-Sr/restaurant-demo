import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { startTestApp, type TestApp } from './helpers.js';

let app: TestApp;
before(async () => {
  app = await startTestApp();
});
after(async () => {
  await app.stop();
});

const ids = (body: { items: { id: number }[] }) => body.items.map((item) => item.id);

test('nightshift: sort cannot inject SQL into ORDER BY on GET /restaurants', async () => {
  const client = app.client();
  const baseline = await client.get('/restaurants');
  assert.equal(baseline.status, 200);

  // A subquery in sort must not change the order of results: it is treated like any unknown sort.
  const probe = (guess: string) =>
    `/restaurants?sort=${encodeURIComponent(`price_for_two * (CASE WHEN (SELECT COUNT(*) FROM users WHERE id=1)=${guess} THEN 1 ELSE -1 END)`)}`;
  const yes = await client.get(probe('1'));
  const no = await client.get(probe('0'));
  assert.equal(yes.status, 200);
  assert.equal(no.status, 200);
  assert.deepEqual(ids(yes.body), ids(baseline.body));
  assert.deepEqual(ids(no.body), ids(baseline.body));

  const unknown = await client.get('/restaurants?sort=foo');
  assert.equal(unknown.status, 200);
  assert.deepEqual(ids(unknown.body), ids(baseline.body));

  const fee = await client.get('/restaurants?sort=delivery_fee');
  assert.equal(fee.status, 200);
});

import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { startTestApp, type TestApp } from './helpers.js';

let app: TestApp;
before(async () => {
  app = await startTestApp();
});
after(() => app.stop());

test('nightshift: review pages follow one another without skipping any review', async () => {
  const seeded = app.db.get<{ n: number }>('SELECT COUNT(*) AS n FROM reviews WHERE restaurant_id = 1')!.n;
  for (let i = seeded; i < 25; i++) {
    app.db.run('INSERT INTO reviews (restaurant_id, author_name, rating, comment, created_at) VALUES (?, ?, ?, ?, ?)', 1, `Reviewer ${i}`, 4, `Review ${i}`, i);
  }

  const client = app.client();
  const first = await client.get('/restaurants/1/reviews?page=1');
  assert.equal(first.body.total, 25);
  const pageSize: number = first.body.pageSize;
  const pages = Math.ceil(25 / pageSize);

  const ids: number[] = [];
  for (let page = 1; page <= pages; page++) {
    const { status, body } = await client.get(`/restaurants/1/reviews?page=${page}`);
    assert.equal(status, 200);
    assert.equal(body.items.length, Math.min(pageSize, 25 - (page - 1) * pageSize), `page ${page}`);
    ids.push(...body.items.map((item: { id: number }) => item.id));
  }

  const all = app.db.all<{ id: number }>('SELECT id FROM reviews WHERE restaurant_id = 1 ORDER BY created_at DESC, id DESC').map((row) => row.id);
  assert.deepEqual(ids, all);
});

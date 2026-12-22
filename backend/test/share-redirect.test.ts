import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { startTestApp, type TestApp } from './helpers.js';

let app: TestApp;
let base: string;
before(async () => {
  app = await startTestApp();
  base = (app.client() as unknown as { base: string }).base;
});
after(async () => {
  await app.stop();
});

const share = async (next?: string) => {
  const query = next === undefined ? '' : `?next=${encodeURIComponent(next)}`;
  const response = await fetch(`${base}/api/restaurants/1/share${query}`, { redirect: 'manual' });
  await response.text();
  return { status: response.status, location: response.headers.get('location') };
};

test('nightshift: share link does not redirect to another site through next', async () => {
  for (const next of ['https://evil.example/login', '//evil.example/login', '/\\evil.example/login', 'javascript:alert(1)']) {
    const { status, location } = await share(next);
    assert.equal(status, 302, next);
    assert.equal(location, '/restaurants/1', next);
  }

  assert.equal((await share()).location, '/restaurants/1');
  assert.equal((await share('/restaurants/1?tab=reviews')).location, '/restaurants/1?tab=reviews');
});

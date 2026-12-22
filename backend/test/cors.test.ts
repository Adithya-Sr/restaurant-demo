import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { startTestApp, type TestApp } from './helpers.js';

let app: TestApp;
before(async () => {
  app = await startTestApp();
});
after(() => app.stop());

test('nightshift: the API does not let other origins make credentialed requests', async () => {
  const base = `http://127.0.0.1:${new URL((app.client() as unknown as { base: string }).base).port}`;
  const evil = 'https://evil.example.com';
  for (const method of ['GET', 'OPTIONS']) {
    const response = await fetch(`${base}/api/restaurants`, {
      method,
      headers: { Origin: evil, 'Access-Control-Request-Method': 'POST' },
    });
    await response.text();
    assert.notEqual(response.headers.get('access-control-allow-origin'), evil, method);
    assert.notEqual(response.headers.get('access-control-allow-origin'), '*', method);
    assert.equal(response.headers.get('access-control-allow-credentials'), null, method);
  }
});

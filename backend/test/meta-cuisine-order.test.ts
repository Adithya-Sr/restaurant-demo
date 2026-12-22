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

test('nightshift: /meta lists cuisines alphabetically regardless of case and accents', async () => {
  app.db.run('UPDATE restaurants SET cuisines = ? WHERE id = 1', '|South Indian|café|Éclairs|');
  const { status, body } = await app.client().get('/meta');
  assert.equal(status, 200);
  const cuisines: string[] = body.cuisines;
  assert.ok(cuisines.includes('café') && cuisines.includes('Éclairs'));
  assert.deepEqual(cuisines, [...cuisines].sort((a, b) => a.localeCompare(b)));
  assert.ok(cuisines.indexOf('café') < cuisines.indexOf('Italian'));
  assert.ok(cuisines.indexOf('Éclairs') < cuisines.indexOf('Italian'));
});

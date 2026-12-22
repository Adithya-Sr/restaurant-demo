import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { test } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { addressBody } from '../src/validation.js';

const validationUrl = pathToFileURL(fileURLToPath(new URL('../src/validation.ts', import.meta.url))).href;

test('nightshift: a long address ending in < is rejected quickly instead of hanging the validator', () => {
  // A catastrophic regex blocks the thread, so validate in a child process that can be killed.
  const script = `
    const { addressBody } = await import(${JSON.stringify(validationUrl)});
    const result = addressBody.safeParse({ label: 'Home', line1: 'a '.repeat(70) + '<', city: process.argv[1], pincode: '560001' });
    process.stdout.write(JSON.stringify(result.success));
  `;
  const city = addressBody.shape.city.options[0];
  const started = Date.now();
  const child = spawnSync(process.execPath, ['--import', 'tsx', '--input-type=module', '-e', script, city], { encoding: 'utf8', timeout: 5000 });
  const elapsed = Date.now() - started;
  assert.equal(child.error, undefined, `validation did not finish within 5s (${elapsed}ms)`);
  assert.equal(child.stdout, 'false', child.stderr);
});

test('nightshift: ordinary addresses still pass and < or > is still refused', () => {
  const city = addressBody.shape.city.options[0];
  const base = { label: 'Home', city, pincode: '560001' };
  assert.equal(addressBody.safeParse({ ...base, line1: '12, MG Road  Indiranagar' }).success, true);
  assert.equal(addressBody.safeParse({ ...base, line1: '12 <b>MG</b> Road' }).success, false);
  assert.equal(addressBody.safeParse({ ...base, line1: '12 MG Road >' }).success, false);
});

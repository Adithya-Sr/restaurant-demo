import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addressBody } from '../src/validation.js';

const address = (line1: string) => ({ label: 'Home', line1, city: 'Delhi', pincode: '110001' });

test('an address line may hold anything except angle brackets', () => {
  assert.equal(addressBody.parse(address('  14, 3rd Cross,  5th Block ')).line1, '14, 3rd Cross,  5th Block');
  for (const line1 of ['', '   ', '<b>', '1 New Road <', '1 > 2']) {
    assert.equal(addressBody.safeParse(address(line1)).success, false, JSON.stringify(line1));
  }
});

test('a rejected address line does not cause exponential backtracking', () => {
  // Long enough to take seconds if the pattern backtracks, short enough that a regression fails instead of hanging.
  const started = performance.now();
  assert.equal(addressBody.safeParse(address(`${'a'.repeat(26)}<`)).success, false);
  const elapsed = performance.now() - started;
  assert.ok(elapsed < 1000, `took ${Math.round(elapsed)} ms`);
});

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { registerBody } from '../src/validation.js';

const base = { name: 'Asha', email: 'asha@example.com', password: 'password123' };

test('nightshift: a plain 10-digit mobile number starting with 91 is accepted unchanged', () => {
  for (const [input, expected] of [
    ['9123456789', '9123456789'],
    ['9191234567', '9191234567'],
    ['+919123456789', '9123456789'],
    ['919123456789', '9123456789'],
    ['+91 98765-43210', '9876543210'],
  ] as const) {
    const result = registerBody.safeParse({ ...base, phone: input });
    assert.ok(result.success, `${input} should be accepted`);
    assert.equal(result.data.phone, expected);
  }
  assert.equal(registerBody.safeParse({ ...base, phone: '12345678' }).success, false);
});

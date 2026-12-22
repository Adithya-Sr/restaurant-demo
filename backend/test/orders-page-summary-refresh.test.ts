import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

// The frontend has no test runner, so this checks the orders page wiring directly:
// the list at /orders polls while an order is in progress, and the summary line must
// be refetched whenever that list changes, or it keeps counting an order that was
// later rejected or cancelled.
const page = readFileSync(new URL('../../frontend/src/app/orders/page.tsx', import.meta.url), 'utf8');

test('nightshift: the orders page refreshes its summary whenever the polled orders list changes', () => {
  const summaryHook = /\{([^}]*)\}\s*=\s*useApi<[^>]*>\(\s*'\/orders\/summary'/.exec(page);
  assert.ok(summaryHook, "the summary's useApi result must be destructured so it can be reloaded");
  const reloadAlias = /\breload\s*:\s*(\w+)/.exec(summaryHook[1]!)?.[1];
  assert.ok(reloadAlias, "the summary's reload function must be taken from useApi");

  const effects = [...page.matchAll(/useEffect\(\s*\(\)\s*=>\s*\{([\s\S]*?)\}\s*,\s*\[([^\]]*)\]\s*\)/g)];
  const refresh = effects.find(([, body, deps]) => new RegExp(`\\b${reloadAlias}\\(`).test(body!) && /\bdata\b/.test(deps!));
  assert.ok(refresh, 'the summary must be reloaded in an effect that depends on the orders list data');
});

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

test('docker-compose publishes ports on loopback only', () => {
  const compose = readFileSync(new URL('../../docker-compose.yml', import.meta.url), 'utf8');
  const ports = [...compose.matchAll(/^\s*-\s*["']?(\d[^"'\s]*:\d+)["']?\s*$/gm)].map((m) => m[1]);
  assert.ok(ports.length > 0, 'expected at least one published port');
  for (const port of ports) assert.match(port, /^127\.0\.0\.1:\d+:\d+$/, port);
});

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const sessionPath = fileURLToPath(new URL('../../frontend/src/lib/session.tsx', import.meta.url));

type Role = 'customer' | 'owner';
type Destination = (user: { role: Role }, next: string | null) => string;

// Pulls `destination` out of the client module and runs it against a fake window,
// since the module itself needs React and the browser.
function loadDestination(origin: string): Destination {
  const source = readFileSync(sessionPath, 'utf8');
  const start = source.indexOf('export function destination(');
  assert.ok(start >= 0, 'destination() not found in session.tsx');
  const end = /\r?\n\}/.exec(source.slice(start));
  assert.ok(end, 'end of destination() not found');
  const fn = source.slice(start, start + end.index + end[0].length).replace(/^export\s+/, '');
  const js = ts.transpileModule(`type User = { role: string };\n${fn}`, {
    compilerOptions: { target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const window = { location: { origin } };
  return new Function('window', 'URL', `${js}\nreturn destination;`)(window, URL) as Destination;
}

test('nightshift: sign-in destination never returns a protocol-relative path', () => {
  const origin = 'https://shop.example';
  const destination = loadDestination(origin);
  const customer = { role: 'customer' as const };

  for (const next of ['/.//evil.com/fake-login', `${origin}//evil.com`, '//evil.com', '/\\evil.com', '////evil.com']) {
    const result = destination(customer, next);
    assert.ok(result.startsWith('/'), `${next} -> ${result}`);
    assert.ok(!/^\/[/\\]/.test(result), `${next} -> ${result}`);
    // Whatever comes back must stay on the same site when the browser resolves it.
    assert.equal(new URL(result, origin).origin, origin, `${next} -> ${result}`);
  }

  assert.equal(destination(customer, '/restaurants/1?tab=reviews'), '/restaurants/1?tab=reviews');
  assert.equal(destination(customer, null), '/');
  assert.equal(destination({ role: 'owner' }, '/owner/menu'), '/owner/menu');
  assert.equal(destination(customer, '/owner/menu'), '/');
});

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const discoverPath = fileURLToPath(new URL('../../frontend/src/components/discover.tsx', import.meta.url));

// Returns the opening tag text of the <button> that wraps the given label, skipping `>` inside {...} and quotes.
function buttonTagFor(source: string, label: string): string | undefined {
  const re = /<button\b/g;
  let match: RegExpExecArray | null;
  while ((match = re.exec(source))) {
    let depth = 0;
    let quote: string | null = null;
    let i = match.index + match[0].length;
    for (; i < source.length; i++) {
      const ch = source[i];
      if (quote) {
        if (ch === quote) quote = null;
      } else if (ch === '"' || ch === "'" || ch === '`') {
        quote = ch;
      } else if (ch === '{') {
        depth++;
      } else if (ch === '}') {
        depth--;
      } else if (ch === '>' && depth === 0) {
        break;
      }
    }
    const end = source.indexOf('</button>', i);
    if (source.slice(i + 1, end).trim() === label) return source.slice(match.index, i + 1);
  }
  return undefined;
}

test('nightshift: the discover search button declares an explicit submit type', () => {
  const source = readFileSync(discoverPath, 'utf8');
  const tag = buttonTagFor(source, 'Search');
  assert.ok(tag, 'expected a Search <button> in the discover page');
  assert.match(tag, /\stype="submit"/, `search button has no explicit type: ${tag}`);
});

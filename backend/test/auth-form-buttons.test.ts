import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const formPath = fileURLToPath(new URL('../../frontend/src/components/auth-form.tsx', import.meta.url));

// Returns the opening tag text of every <button> in a TSX source, skipping `>` inside {...} and quotes.
function buttonTags(source: string): string[] {
  const tags: string[] = [];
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
    tags.push(source.slice(match.index, i + 1));
  }
  return tags;
}

test('nightshift: every auth form button declares an explicit type', () => {
  const source = readFileSync(formPath, 'utf8');
  const tags = buttonTags(source);
  assert.ok(tags.length > 0, 'expected at least one <button> in the auth form');
  for (const tag of tags) {
    assert.match(tag, /\stype="(button|submit|reset)"/, `button has no explicit type: ${tag}`);
  }
});

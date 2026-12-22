import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const formPath = fileURLToPath(new URL('../../frontend/src/components/address-form.tsx', import.meta.url));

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

test('nightshift: the address form save button declares an explicit submit type', () => {
  const source = readFileSync(formPath, 'utf8');
  const saveAt = source.indexOf('Save address');
  assert.ok(saveAt > 0, 'expected a Save address button in the address form');
  const save = buttonTags(source.slice(0, saveAt)).at(-1);
  assert.ok(save, 'expected a <button> before the Save address label');
  assert.match(save, /\stype="submit"/, `Save address button has no explicit type: ${save}`);
});

test('nightshift: every address form button declares an explicit type', () => {
  const source = readFileSync(formPath, 'utf8');
  for (const tag of buttonTags(source)) {
    assert.match(tag, /\stype="(button|submit|reset)"/, `button has no explicit type: ${tag}`);
  }
});

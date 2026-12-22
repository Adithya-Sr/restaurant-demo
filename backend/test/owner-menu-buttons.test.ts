import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const pagePath = fileURLToPath(new URL('../../frontend/src/app/owner/menu/page.tsx', import.meta.url));

// Returns the opening tag text of every <button> in a TSX source, skipping `>` inside {...} and quotes.
function buttonTags(source: string): { tag: string; line: number }[] {
  const tags: { tag: string; line: number }[] = [];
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
    tags.push({ tag: source.slice(match.index, i + 1), line: source.slice(0, match.index).split('\n').length });
  }
  return tags;
}

test('nightshift: the dish form save button declares an explicit submit type', () => {
  const source = readFileSync(pagePath, 'utf8');
  const saveAt = source.indexOf('Save dish');
  assert.ok(saveAt > 0, 'expected a Save dish button on the owner menu page');
  const save = buttonTags(source.slice(0, saveAt)).at(-1);
  assert.ok(save, 'expected a <button> before the Save dish label');
  assert.match(save.tag, /\stype="submit"/, `Save dish button has no explicit type: ${save.tag}`);
});

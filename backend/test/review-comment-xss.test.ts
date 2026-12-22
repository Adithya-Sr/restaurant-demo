import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const pagePath = fileURLToPath(new URL('../../frontend/src/app/restaurants/[id]/page.tsx', import.meta.url));

// Returns the source of the Reviews component, from its declaration to the next top-level function.
function reviewsComponent(source: string): string | undefined {
  const start = source.indexOf('function Reviews(');
  if (start === -1) return undefined;
  const next = source.indexOf('\nfunction ', start + 1);
  const nextExport = source.indexOf('\nexport ', start + 1);
  const ends = [next, nextExport].filter((i) => i !== -1);
  return source.slice(start, ends.length ? Math.min(...ends) : undefined);
}

test('nightshift: review comments are rendered as text, not injected as raw HTML', () => {
  const source = readFileSync(pagePath, 'utf8');
  const component = reviewsComponent(source);
  assert.ok(component, 'expected a Reviews component on the restaurant page');
  // A comment such as `<img src=x onerror="...">` must never reach the DOM as markup.
  assert.doesNotMatch(component, /dangerouslySetInnerHTML/, 'Reviews injects review content as raw HTML');
  assert.doesNotMatch(component, /__html/, 'Reviews injects review content as raw HTML');
  // React escapes text children, so the comment must be rendered as a JSX expression child.
  assert.match(component, />\s*\{review\.comment\}\s*</, 'review comment is not rendered as an escaped text child');
});

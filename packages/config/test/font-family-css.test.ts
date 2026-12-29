import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fontFamilyCss } from '../src/utils/fontFamilyCss.ts';

/**
 * Reads `css` the way a style sheet reads a single-quoted string: a backslash
 * takes the next character as it is, and the first quote without one ends the
 * string. Returns the name when `css` is one such string and nothing else.
 */
function nameInOneQuotedString(css: string): string | null {
  if (!css.startsWith("'")) return null;
  let name = '';
  for (let at = 1; at < css.length; at++) {
    if (css[at] === '\\') {
      at++;
      name += css[at] ?? '';
    } else if (css[at] === "'") {
      return at === css.length - 1 ? name : null;
    } else {
      name += css[at];
    }
  }
  return null;
}

test('an ordinary font name is put in quotes and nothing else', () => {
  assert.equal(fontFamilyCss('Cascadia Code'), "'Cascadia Code'");
});

test('a quote in a font name stays inside the quoted name', () => {
  assert.equal(fontFamilyCss("Mom's Font"), "'Mom\\'s Font'");
});

for (const name of [
  'ends with a backslash\\',
  "a\\', serif, 'b\\",
  '\\\\two backslashes',
  "\\'",
]) {
  test(`the name ${JSON.stringify(name)} closes as one quoted name`, () => {
    assert.equal(nameInOneQuotedString(fontFamilyCss(name)), name);
  });
}

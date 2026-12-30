import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { ArgumentEditor } from '../src/components/UpdateScriptModal.tsx';

/** What each argument field shows while it is empty. */
function hintsOf(args: string[]) {
  const markup = renderToStaticMarkup(
    createElement(ArgumentEditor, { args, onChange: () => {} })
  );
  return [...markup.matchAll(/<input[^>]*placeholder="([^"]*)"/g)].map(
    ([, hint]) => hint.replaceAll('&quot;', '"')
  );
}

test('an empty argument field shows that text with spaces goes in double quotes', () => {
  assert.deepEqual(hintsOf(['']), ['e.g. --flag or "text with spaces"']);
});

test('a field that already has text keeps the same hint for when it is emptied', () => {
  assert.deepEqual(hintsOf(['--new-window', '']), [
    'e.g. --flag or "text with spaces"',
    'e.g. --flag or "text with spaces"',
  ]);
});

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { ArgumentEditor } from '../src/components/UpdateScriptModal.tsx';

function textOf(args: string[]) {
  const markup = renderToStaticMarkup(
    createElement(ArgumentEditor, { args, onChange: () => {} })
  );
  return markup.replace(/<svg.*?<\/svg>/g, '').replace(/<[^>]+>/g, ' ');
}

test('the editor says that a space starts a new argument and how to keep one together', () => {
  const text = textOf([]);

  assert.match(text, /A space starts a new argument\./);
  assert.match(text, /&quot;double quotes&quot;/);
});

test('the note is there whether or not arguments have been added', () => {
  assert.match(textOf(['--new-window']), /A space starts a new argument\./);
});

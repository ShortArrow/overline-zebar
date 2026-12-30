import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

// The config package asks the browser for the system colour scheme as soon as
// it is loaded, so the browser's answer has to be in place before the import.
Object.defineProperty(globalThis, 'window', {
  value: { matchMedia: () => ({ matches: false }) },
  configurable: true,
});
const { defaultConfig } = await import('@overline-zebar/config');
const { ConfigStateContext, ConfigDispatchContext } = await import(
  '@overline-zebar/config/src/ConfigReducer.tsx'
);
const { default: App } = await import('../src/App.tsx');

function launcherWith(applications: unknown[]) {
  const state = {
    ...defaultConfig,
    widgets: { ...defaultConfig.widgets, 'script-launcher': { applications } },
  };
  return renderToStaticMarkup(
    createElement(
      ConfigStateContext.Provider,
      { value: state },
      createElement(
        ConfigDispatchContext.Provider,
        { value: () => {} },
        createElement(App)
      )
    )
  );
}

test('with no commands the launcher says where they will show up', () => {
  assert.match(launcherWith([]), /Scripts you add will show up here/);
});

test('with a command the launcher shows its title and not the empty note', () => {
  const markup = launcherWith([
    { id: 'a', title: 'Notes', command: 'notepad', args: [], icon: 'FileCode' },
  ]);

  assert.match(markup, />Notes</);
  assert.doesNotMatch(markup, /Scripts you add will show up here/);
});

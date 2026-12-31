import '../../../packages/config/test/support/dom.mjs';

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';

const { defaultConfig } = await import('@overline-zebar/config');
const { ConfigStateContext, ConfigDispatchContext } = await import(
  '@overline-zebar/config/src/ConfigReducer.tsx'
);
const { default: App } = await import('../src/App.tsx');

async function drawLauncherWith(applications: unknown[]) {
  const state = {
    ...defaultConfig,
    widgets: { ...defaultConfig.widgets, 'script-launcher': { applications } },
  };
  const container = document.body.appendChild(document.createElement('div'));
  const root = createRoot(container);
  await act(async () => {
    root.render(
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
  });
  return container;
}

test("a tile's right-click menu is headed by the script's name", async () => {
  const launcher = await drawLauncherWith([
    { id: 'a', title: 'Notes', command: 'notepad', args: [], icon: 'FileCode' },
  ]);
  const tile = [...launcher.querySelectorAll('button')].find(
    (button) => button.textContent === 'Notes'
  );
  assert.ok(tile);

  await act(async () => {
    tile.dispatchEvent(
      new MouseEvent('contextmenu', { bubbles: true, cancelable: true })
    );
  });

  const menu = document.querySelector('[role="menu"]');
  assert.ok(menu, 'the menu opened');
  assert.match(menu.textContent ?? '', /^Notes/);
});

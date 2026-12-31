import '../../../packages/config/test/support/dom.mjs';

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { act, createElement, useReducer } from 'react';
import { createRoot } from 'react-dom/client';

const { defaultConfig } = await import('@overline-zebar/config');
const { ConfigStateContext, ConfigDispatchContext, configReducer } =
  await import('@overline-zebar/config/src/ConfigReducer.tsx');
const { ConfigManagement } = await import(
  '../src/components/pages/ConfigManagement.tsx'
);

const STORAGE_KEY = 'overline-zebar-config';
const DEFAULTS_AS_SHIPPED = structuredClone(defaultConfig);

test('pressing Reset Config puts the shown and the saved settings back to the defaults', async () => {
  const changed = {
    ...defaultConfig,
    app: {
      ...defaultConfig.app,
      radius: '1.25rem',
      themes: [
        ...defaultConfig.app.themes,
        { id: 'mine', name: 'mine', colors: { '--background': '#101010' } },
      ],
    },
    widgets: {
      ...defaultConfig.widgets,
      main: { ...defaultConfig.widgets.main, marginX: 12 },
      'script-launcher': {
        applications: [
          { id: 'a', title: 'Notes', command: 'notepad', args: [], icon: '' },
        ],
      },
    },
  };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(changed));
  let shown = changed;
  function Widget() {
    const [state, dispatch] = useReducer(configReducer, changed);
    shown = state;
    return createElement(
      ConfigStateContext.Provider,
      { value: state },
      createElement(
        ConfigDispatchContext.Provider,
        { value: dispatch },
        createElement(ConfigManagement)
      )
    );
  }
  const container = document.body.appendChild(document.createElement('div'));
  await act(async () => {
    createRoot(container).render(createElement(Widget));
  });
  const reset = [...container.querySelectorAll('button')].find(
    (button) => button.textContent === 'Reset Config'
  );
  assert.ok(reset);
  assert.notDeepEqual(shown, DEFAULTS_AS_SHIPPED);

  await act(async () => {
    reset.dispatchEvent(
      new MouseEvent('click', { bubbles: true, cancelable: true })
    );
  });

  assert.deepEqual(shown, DEFAULTS_AS_SHIPPED);
  assert.deepEqual(
    JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null'),
    DEFAULTS_AS_SHIPPED
  );
});

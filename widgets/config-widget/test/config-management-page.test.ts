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

/**
 * A copy of the settings in which every text, number, yes/no and empty value
 * differs from the original. Lists keep their length.
 */
function everySettingChanged<T>(value: T): T {
  if (typeof value === 'string') return `${value}!` as T;
  if (typeof value === 'number') return (value + 1) as T;
  if (typeof value === 'boolean') return !value as T;
  if (value === null) return 'set' as T;
  if (Array.isArray(value)) return value.map(everySettingChanged) as T;
  return Object.fromEntries(
    Object.entries(value as object).map(([key, inner]) => [
      key,
      everySettingChanged(inner),
    ])
  ) as T;
}

test('pressing Reset Config puts the shown and the saved settings back to the defaults', async () => {
  const changed = everySettingChanged(DEFAULTS_AS_SHIPPED);
  changed.app.themes.push({
    id: 'mine',
    name: 'mine',
    colors: { '--background': '#101010' },
  });
  changed.widgets['script-launcher'].applications.push({
    id: 'a',
    title: 'Notes',
    command: 'notepad',
    args: [],
    icon: '',
  });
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

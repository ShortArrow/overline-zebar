import '../../../packages/config/test/support/dom.mjs';

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { act, createElement, useReducer } from 'react';
import { createRoot } from 'react-dom/client';

// The launcher asks for its providers when its module loads, so the window
// manager has to be reporting before the import below.
const { reports, startedPresets } = await import(
  '../../../packages/config/test/support/zebar-stub.mjs'
);
const commandsRun: string[] = [];
reports.glazewm = {
  async runCommand(command: string) {
    commandsRun.push(command);
  },
};

const { defaultConfig } = await import('@overline-zebar/config');
const { ConfigStateContext, ConfigDispatchContext, configReducer } =
  await import('@overline-zebar/config/src/ConfigReducer.tsx');
const { default: App } = await import('../src/App.tsx');

test('pressing a script tile runs that script, its command followed by its arguments if it has any', async () => {
  const settings = structuredClone({
    ...defaultConfig,
    widgets: {
      ...defaultConfig.widgets,
      'script-launcher': {
        applications: [
          {
            id: 'a',
            title: 'Notes',
            command: 'notepad',
            args: ['todo.txt'],
            icon: 'FileCode',
          },
          {
            id: 'b',
            title: 'Paint',
            command: 'mspaint',
            args: ['/p', 'sketch.png'],
            icon: 'AppWindow',
          },
          {
            id: 'c',
            title: 'Terminal',
            command: 'wt',
            args: [],
            icon: 'Settings',
          },
        ],
      },
    },
  });
  function Widget() {
    const [state, dispatch] = useReducer(configReducer, settings);
    return createElement(
      ConfigStateContext.Provider,
      { value: state },
      createElement(
        ConfigDispatchContext.Provider,
        { value: dispatch },
        createElement(App)
      )
    );
  }
  localStorage.setItem('overline-zebar-config', JSON.stringify(settings));
  const container = document.body.appendChild(document.createElement('div'));
  await act(async () => {
    createRoot(container).render(createElement(Widget));
  });
  const pressTile = async (name: string) => {
    const tile = [...container.querySelectorAll('button:has(> span)')].find(
      (candidate) => candidate.textContent === name
    );
    assert.ok(tile, `a tile named ${name}`);
    await act(async () => {
      tile.dispatchEvent(
        new MouseEvent('click', { bubbles: true, cancelable: true })
      );
    });
  };

  await pressTile('Paint');
  await pressTile('Terminal');

  assert.deepEqual(
    commandsRun.map((command) => command.trimEnd()),
    ['shell-exec mspaint /p sketch.png', 'shell-exec wt']
  );
});

test('pressing the gear asks Zebar to open the settings window', async () => {
  const container = document.body.appendChild(document.createElement('div'));
  function Widget() {
    const [state, dispatch] = useReducer(configReducer, defaultConfig);
    return createElement(
      ConfigStateContext.Provider,
      { value: state },
      createElement(
        ConfigDispatchContext.Provider,
        { value: dispatch },
        createElement(App)
      )
    );
  }
  await act(async () => {
    createRoot(container).render(createElement(Widget));
  });
  const gear = [...container.querySelectorAll('button')].find((button) =>
    button.querySelector('svg.lucide-settings')
  );
  assert.ok(gear, 'the gear button');
  startedPresets.length = 0;

  await act(async () => {
    gear.dispatchEvent(
      new MouseEvent('click', { bubbles: true, cancelable: true })
    );
  });

  assert.deepEqual(startedPresets, [['config-widget', 'default', undefined]]);
});

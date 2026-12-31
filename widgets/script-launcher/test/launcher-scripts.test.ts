import '../../../packages/config/test/support/dom.mjs';

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { act, createElement, useReducer } from 'react';
import { createRoot } from 'react-dom/client';

const { defaultConfig } = await import('@overline-zebar/config');
const { ConfigStateContext, ConfigDispatchContext, configReducer } =
  await import('@overline-zebar/config/src/ConfigReducer.tsx');
const { default: App } = await import('../src/App.tsx');

type Script = {
  id: string;
  title: string;
  command: string;
  args: string[];
  icon: string;
};

const NOTES: Script = {
  id: 'a',
  title: 'Notes',
  command: 'notepad',
  args: [],
  icon: 'FileCode',
};
const PAINT: Script = {
  id: 'b',
  title: 'Paint',
  command: 'mspaint',
  args: [],
  icon: 'AppWindow',
};

/**
 * A launcher drawn on the page with the given scripts, keeping its settings
 * the way the widget does. `scripts()` is what the settings hold now.
 */
async function launcherWith(scripts: Script[]) {
  let settings = {
    ...defaultConfig,
    widgets: {
      ...defaultConfig.widgets,
      'script-launcher': { applications: scripts },
    },
  };
  function Widget() {
    const [state, dispatch] = useReducer(configReducer, settings);
    settings = state;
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
  document.body.replaceChildren();
  localStorage.clear();
  const container = document.body.appendChild(document.createElement('div'));
  await act(async () => {
    createRoot(container).render(createElement(Widget));
  });
  return {
    scripts: () => settings.widgets['script-launcher'].applications,
    tileNames: () =>
      [...container.querySelectorAll('button span')].map(
        (name) => name.textContent
      ),
    container,
  };
}

function buttonNamed(name: string, within: ParentNode = document) {
  const button = [...within.querySelectorAll('button')].find(
    (candidate) => candidate.textContent === name
  );
  assert.ok(button, `a button named ${name}`);
  return button;
}

async function press(element: Element) {
  await act(async () => {
    element.dispatchEvent(
      new MouseEvent('click', { bubbles: true, cancelable: true })
    );
  });
}

async function type(placeholderStart: string, text: string) {
  const input = [...document.querySelectorAll('input')].find((candidate) =>
    candidate.placeholder.startsWith(placeholderStart)
  );
  assert.ok(input, `an input for ${placeholderStart}`);
  await act(async () => {
    Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      'value'
    )?.set?.call(input, text);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
}

async function openMenuOf(name: string) {
  await act(async () => {
    buttonNamed(name).dispatchEvent(
      new MouseEvent('contextmenu', { bubbles: true, cancelable: true })
    );
  });
  const menu = document.querySelector('[role="menu"]');
  assert.ok(menu, 'the menu opened');
  return menu;
}

function menuItemNamed(name: string, menu: Element) {
  const item = [...menu.querySelectorAll('[role="menuitem"]')].find(
    (candidate) => candidate.textContent === name
  );
  assert.ok(item, `a menu item named ${name}`);
  return item;
}

test('a script added through the dialog is kept and shown as a tile', async () => {
  const launcher = await launcherWith([NOTES]);
  const addButton = [...launcher.container.querySelectorAll('button')].at(-2);
  assert.ok(addButton);

  await press(addButton);
  await type('Title', 'Paint');
  await type('Shell command', 'mspaint');
  await press(buttonNamed('Add'));

  const scripts = launcher.scripts();
  assert.deepEqual(
    scripts.map(({ title, command, args }) => ({ title, command, args })),
    [
      { title: 'Notes', command: 'notepad', args: [] },
      { title: 'Paint', command: 'mspaint', args: [] },
    ]
  );
  assert.notEqual(scripts[1].id, '');
  assert.notEqual(scripts[1].id, scripts[0].id);
  assert.deepEqual(launcher.tileNames(), ['Notes', 'Paint']);
});

test("Delete in a script's menu removes that script and no other", async () => {
  const launcher = await launcherWith([NOTES, PAINT]);

  await press(menuItemNamed('Delete', await openMenuOf('Paint')));

  assert.deepEqual(launcher.scripts(), [NOTES]);
  assert.deepEqual(launcher.tileNames(), ['Notes']);
});

test("Edit in a script's menu changes that script and keeps its place", async () => {
  const launcher = await launcherWith([NOTES, PAINT]);

  await press(menuItemNamed('Edit', await openMenuOf('Notes')));
  await type('Title', 'Editor');
  await type('Shell command', 'code');
  await press(buttonNamed('Update'));

  assert.deepEqual(launcher.scripts(), [
    { ...NOTES, title: 'Editor', command: 'code' },
    PAINT,
  ]);
  assert.deepEqual(launcher.tileNames(), ['Editor', 'Paint']);
});

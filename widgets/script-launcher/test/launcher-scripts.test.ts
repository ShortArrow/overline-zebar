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
  args: ['todo.txt'],
  icon: 'FileCode',
};
const PAINT: Script = {
  id: 'b',
  title: 'Paint',
  command: 'mspaint',
  args: ['/p', 'sketch.png'],
  icon: 'AppWindow',
};
const TERMINAL: Script = {
  id: 'c',
  title: 'Terminal',
  command: 'wt',
  args: ['-d', '.'],
  icon: 'Settings',
};

/**
 * A launcher drawn on the page with the given scripts, keeping its settings
 * in a reducer as the widget does. `scripts()` is what those settings hold
 * now; what is saved to storage is not looked at.
 */
async function launcherWith(scripts: Script[]) {
  let settings = structuredClone({
    ...defaultConfig,
    widgets: {
      ...defaultConfig.widgets,
      'script-launcher': { applications: scripts },
    },
  });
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
  localStorage.setItem('overline-zebar-config', JSON.stringify(settings));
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

async function addThroughDialog(
  launcher: Awaited<ReturnType<typeof launcherWith>>,
  script: { title: string; command: string; argument: string }
) {
  const addButton = [...launcher.container.querySelectorAll('button')].at(-2);
  assert.ok(addButton);
  await press(addButton);
  await type('Title', script.title);
  await type('Shell command', script.command);
  await press(buttonNamed('Add Argument'));
  await type('e.g.', script.argument);
  await press(buttonNamed('Add'));
}

const withoutId = ({ title, command, args }: Script) => ({
  title,
  command,
  args,
});

test('a script added through the dialog goes after the existing scripts', async () => {
  const launcher = await launcherWith([NOTES, PAINT]);

  await addThroughDialog(launcher, {
    title: 'Terminal',
    command: 'wt',
    argument: '--here',
  });

  assert.deepEqual(launcher.scripts().slice(0, 2), [NOTES, PAINT]);
  assert.deepEqual(launcher.scripts().slice(2).map(withoutId), [
    { title: 'Terminal', command: 'wt', args: ['--here'] },
  ]);
  assert.deepEqual(launcher.tileNames(), ['Notes', 'Paint', 'Terminal']);
});

test('Delete removes only that script, also among scripts added one after another', async () => {
  const launcher = await launcherWith([NOTES]);
  await addThroughDialog(launcher, {
    title: 'Paint',
    command: 'mspaint',
    argument: '/p',
  });
  await addThroughDialog(launcher, {
    title: 'Terminal',
    command: 'wt',
    argument: '-d',
  });

  await press(menuItemNamed('Delete', await openMenuOf('Paint')));

  assert.deepEqual(launcher.scripts()[0], NOTES);
  assert.deepEqual(launcher.scripts().slice(1).map(withoutId), [
    { title: 'Terminal', command: 'wt', args: ['-d'] },
  ]);
  assert.deepEqual(launcher.tileNames(), ['Notes', 'Terminal']);
});

test("Delete in a script's menu removes that script and no other", async () => {
  const launcher = await launcherWith([NOTES, PAINT, TERMINAL]);

  await press(menuItemNamed('Delete', await openMenuOf('Paint')));

  assert.deepEqual(launcher.scripts(), [NOTES, TERMINAL]);
  assert.deepEqual(launcher.tileNames(), ['Notes', 'Terminal']);
});

test("Edit in a script's menu changes that script and keeps its place", async () => {
  const launcher = await launcherWith([NOTES, PAINT, TERMINAL]);

  await press(menuItemNamed('Edit', await openMenuOf('Paint')));
  await type('Title', 'Editor');
  await type('Shell command', 'code');
  await press(buttonNamed('Update'));

  assert.deepEqual(launcher.scripts(), [
    NOTES,
    { ...PAINT, title: 'Editor', command: 'code' },
    TERMINAL,
  ]);
  assert.deepEqual(launcher.tileNames(), ['Notes', 'Editor', 'Terminal']);
});

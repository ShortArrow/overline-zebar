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

/** Types into the first input with such a placeholder, or the one at `place`. */
async function type(placeholderStart: string, text: string, place = 0) {
  const input = [...document.querySelectorAll('input')]
    .filter((candidate) => candidate.placeholder.startsWith(placeholderStart))
    .at(place);
  assert.ok(input, `an input for ${placeholderStart}`);
  await act(async () => {
    Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      'value'
    )?.set?.call(input, text);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
}

/** Opens the right-click menu of the tile at that place, counted from 0. */
async function openMenuOfTile(place: number) {
  const tile = document.querySelectorAll('button:has(> span)')[place];
  assert.ok(tile, `a tile at place ${place}`);
  await act(async () => {
    tile.dispatchEvent(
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

const deleteTile = async (place: number) =>
  press(menuItemNamed('Delete', await openMenuOfTile(place)));

type Launcher = Awaited<ReturnType<typeof launcherWith>>;

async function addThroughDialog(
  launcher: Launcher,
  script: { title: string; command: string; args: string[] }
) {
  const addButton = [...launcher.container.querySelectorAll('button')].at(-2);
  assert.ok(addButton);
  await press(addButton);
  await type('Title', script.title);
  await type('Shell command', script.command);
  for (const argument of script.args) {
    await press(buttonNamed('Add Argument'));
    await type('e.g.', argument, -1);
  }
  await press(buttonNamed('Add'));
}

const withoutId = ({ title, command, args }: Script) => ({
  title,
  command,
  args,
});

const SHELL = { title: 'Shell', command: 'pwsh', args: ['-NoLogo', '-NoExit'] };
const EDITOR = { title: 'Editor', command: 'code', args: ['.'] };

test('the first script added through the dialog is the only script', async () => {
  const launcher = await launcherWith([]);

  await addThroughDialog(launcher, SHELL);

  assert.deepEqual(launcher.scripts().map(withoutId), [SHELL]);
  assert.deepEqual(launcher.tileNames(), ['Shell']);
});

test('a script added through the dialog goes after the existing scripts', async () => {
  const launcher = await launcherWith([NOTES, PAINT, TERMINAL]);

  await addThroughDialog(launcher, SHELL);

  assert.deepEqual(launcher.scripts().slice(0, 3), [NOTES, PAINT, TERMINAL]);
  assert.deepEqual(launcher.scripts().slice(3).map(withoutId), [SHELL]);
  assert.deepEqual(launcher.tileNames(), [
    'Notes',
    'Paint',
    'Terminal',
    'Shell',
  ]);
});

test('Delete removes only that script, also among scripts added before and after a delete', async () => {
  const launcher = await launcherWith([NOTES]);
  await addThroughDialog(launcher, SHELL);
  await addThroughDialog(launcher, EDITOR);
  await deleteTile(1);
  await addThroughDialog(launcher, SHELL);

  await deleteTile(1);

  assert.deepEqual(launcher.scripts()[0], NOTES);
  assert.deepEqual(launcher.scripts().slice(1).map(withoutId), [SHELL]);
});

for (const place of [0, 1, 2]) {
  test(`Delete in the menu of the script at place ${place} removes that script and no other`, async () => {
    const scripts = [NOTES, PAINT, TERMINAL];
    const launcher = await launcherWith(scripts);

    await deleteTile(place);

    assert.deepEqual(
      launcher.scripts(),
      scripts.filter((_, at) => at !== place)
    );
    assert.deepEqual(
      launcher.tileNames(),
      scripts.filter((_, at) => at !== place).map(({ title }) => title)
    );
  });
}

test('Delete removes only that script among scripts of the same name and command', async () => {
  const twin = { ...NOTES, id: 'twin', args: ['other.txt'] };
  const launcher = await launcherWith([NOTES, twin, PAINT]);

  await deleteTile(1);

  assert.deepEqual(launcher.scripts(), [NOTES, PAINT]);
});

test('Delete on the only script leaves no script', async () => {
  const launcher = await launcherWith([NOTES]);

  await deleteTile(0);

  assert.deepEqual(launcher.scripts(), []);
  assert.deepEqual(launcher.tileNames(), []);
});

for (const place of [0, 2]) {
  test(`Edit in the menu of the script at place ${place} changes that script and keeps its place`, async () => {
    const scripts = [NOTES, PAINT, TERMINAL];
    const launcher = await launcherWith(scripts);

    await press(menuItemNamed('Edit', await openMenuOfTile(place)));
    await type('Title', 'Editor');
    await press(buttonNamed('Update'));

    assert.deepEqual(
      launcher.scripts(),
      scripts.map((script, at) =>
        at === place ? { ...script, title: 'Editor' } : script
      )
    );
  });
}

test('Edit changes the command the dialog was given', async () => {
  const launcher = await launcherWith([NOTES, PAINT]);

  await press(menuItemNamed('Edit', await openMenuOfTile(1)));
  await type('Shell command', 'code');
  await press(buttonNamed('Update'));

  assert.deepEqual(launcher.scripts(), [NOTES, { ...PAINT, command: 'code' }]);
});

test('Edit changes the arguments the dialog was given', async () => {
  const launcher = await launcherWith([NOTES, PAINT]);

  await press(menuItemNamed('Edit', await openMenuOfTile(1)));
  await press(buttonNamed('Add Argument'));
  await type('e.g.', '/new', -1);
  await press(buttonNamed('Update'));

  assert.deepEqual(launcher.scripts(), [
    NOTES,
    { ...PAINT, args: [...PAINT.args, '/new'] },
  ]);
});

/** Closes the open dialog the way the Escape key does, without Add or Update. */
async function dismissDialog() {
  const dialog = document.querySelector('[role="dialog"]');
  assert.ok(dialog, 'a dialog is open');
  await act(async () => {
    dialog.dispatchEvent(
      new window.KeyboardEvent('keydown', {
        key: 'Escape',
        code: 'Escape',
        bubbles: true,
        cancelable: true,
      })
    );
  });
  // A count, not the element: a failed comparison of the dialog React drew
  // was seen not to come back.
  assert.equal(document.querySelectorAll('[role="dialog"]').length, 0);
}

test('a script added after an Edit was dismissed goes after the existing scripts', async () => {
  const launcher = await launcherWith([NOTES, PAINT]);
  await press(menuItemNamed('Edit', await openMenuOfTile(0)));
  await dismissDialog();

  await addThroughDialog(launcher, SHELL);

  assert.deepEqual(launcher.scripts().slice(0, 2), [NOTES, PAINT]);
  assert.deepEqual(launcher.scripts().slice(2).map(withoutId), [SHELL]);
});

test('a script added after an Edit was saved goes after the existing scripts', async () => {
  const launcher = await launcherWith([NOTES, PAINT]);
  await press(menuItemNamed('Edit', await openMenuOfTile(0)));
  await type('Title', 'Memo');
  await press(buttonNamed('Update'));

  await addThroughDialog(launcher, SHELL);

  assert.deepEqual(launcher.scripts().slice(0, 2), [
    { ...NOTES, title: 'Memo' },
    PAINT,
  ]);
  assert.deepEqual(launcher.scripts().slice(2).map(withoutId), [SHELL]);
});

test('a script is added also when the launcher already holds many', async () => {
  const many = Array.from({ length: 7 }, (_, at) => ({
    ...NOTES,
    id: `n${at}`,
    title: `Notes ${at}`,
  }));
  const launcher = await launcherWith(many);

  await addThroughDialog(launcher, SHELL);

  assert.deepEqual(launcher.scripts().slice(0, 7), many);
  assert.deepEqual(launcher.scripts().slice(7).map(withoutId), [SHELL]);
  assert.deepEqual(launcher.tileNames(), [
    ...many.map(({ title }) => title),
    'Shell',
  ]);
});

test('Edit changes only that script among scripts of the same name', async () => {
  const twin = { ...NOTES, id: 'twin', args: ['other.txt'] };
  const launcher = await launcherWith([NOTES, twin, PAINT]);

  await press(menuItemNamed('Edit', await openMenuOfTile(1)));
  await type('Title', 'Memo');
  await press(buttonNamed('Update'));

  assert.deepEqual(launcher.scripts(), [
    NOTES,
    { ...twin, title: 'Memo' },
    PAINT,
  ]);
});

test('Edit changes the argument that was typed over and no other', async () => {
  const launcher = await launcherWith([NOTES, PAINT]);

  await press(menuItemNamed('Edit', await openMenuOfTile(1)));
  await type('e.g.', '/q', 0);
  await press(buttonNamed('Update'));

  assert.deepEqual(launcher.scripts(), [
    NOTES,
    { ...PAINT, args: ['/q', PAINT.args[1]] },
  ]);
});

test('Edit keeps the icon of the script', async () => {
  const launcher = await launcherWith([NOTES, PAINT]);

  await press(menuItemNamed('Edit', await openMenuOfTile(1)));
  await type('Title', 'Draw');
  await press(buttonNamed('Update'));

  assert.equal(launcher.scripts()[1].icon, PAINT.icon);
});

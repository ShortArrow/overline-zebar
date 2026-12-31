import '../../../packages/config/test/support/dom.mjs';

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { act, createElement, useReducer } from 'react';
import { createRoot } from 'react-dom/client';

const { defaultConfig } = await import('@overline-zebar/config');
const { ConfigStateContext, ConfigDispatchContext, configReducer } =
  await import('@overline-zebar/config/src/ConfigReducer.tsx');
const { ApplicationsTab } = await import(
  '../src/components/pages/widgets/script-launcher/components/ApplicationsTab.tsx'
);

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
const SHELL = { title: 'Shell', command: 'pwsh', args: [] as string[] };

/**
 * The settings window's list of scripts drawn on the page with the given
 * scripts, keeping its settings in a reducer as the window does. `scripts()`
 * is what those settings hold now; what is saved to storage is not looked at.
 */
async function scriptListWith(scripts: Script[]) {
  let settings = structuredClone({
    ...defaultConfig,
    widgets: {
      ...defaultConfig.widgets,
      'script-launcher': { applications: scripts },
    },
  });
  function Page() {
    const [state, dispatch] = useReducer(configReducer, settings);
    settings = state;
    return createElement(
      ConfigStateContext.Provider,
      { value: state },
      createElement(
        ConfigDispatchContext.Provider,
        { value: dispatch },
        createElement(ApplicationsTab)
      )
    );
  }
  document.body.replaceChildren();
  localStorage.setItem('overline-zebar-config', JSON.stringify(settings));
  const container = document.body.appendChild(document.createElement('div'));
  await act(async () => {
    createRoot(container).render(createElement(Page));
  });
  return {
    scripts: () => settings.widgets['script-launcher'].applications,
    listedNames: () =>
      [...container.querySelectorAll('h1')].map((name) => name.textContent),
    /** The Edit button and the Delete button of the script listed at `place`. */
    buttonsOf(place: number) {
      const name = container.querySelectorAll('h1')[place];
      assert.ok(name, `a script listed at place ${place}`);
      let row: Element | null = name;
      while (row && row.querySelectorAll('button').length < 2) {
        row = row.parentElement;
      }
      assert.ok(row, 'the row of that script');
      const [edit, remove] = row.querySelectorAll('button');
      assert.equal(edit.textContent, 'Edit');
      return { edit, remove };
    },
  };
}

function buttonNamed(name: string) {
  const button = [...document.querySelectorAll('button')].find(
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

const withoutId = ({ title, command, args }: Script) => ({
  title,
  command,
  args,
});

test('in the settings window, a new script goes after the existing scripts', async () => {
  const list = await scriptListWith([NOTES, PAINT, TERMINAL]);

  await press(buttonNamed('Add New Application'));
  await type('Title', SHELL.title);
  await type('Shell command', SHELL.command);
  await press(buttonNamed('Add'));

  assert.deepEqual(list.scripts().slice(0, 3), [NOTES, PAINT, TERMINAL]);
  assert.deepEqual(list.scripts().slice(3).map(withoutId), [SHELL]);
  assert.deepEqual(list.listedNames(), ['Notes', 'Paint', 'Terminal', 'Shell']);
});

for (const place of [0, 1, 2]) {
  test(`in the settings window, Edit on the script at place ${place} changes that script and keeps its place`, async () => {
    const scripts = [NOTES, PAINT, TERMINAL];
    const list = await scriptListWith(scripts);

    await press(list.buttonsOf(place).edit);
    await type('Title', 'Editor');
    await press(buttonNamed('Update'));

    assert.deepEqual(
      list.scripts(),
      scripts.map((script, at) =>
        at === place ? { ...script, title: 'Editor' } : script
      )
    );
  });

  test(`in the settings window, Delete on the script at place ${place} removes only that script`, async () => {
    const scripts = [NOTES, PAINT, TERMINAL];
    const list = await scriptListWith(scripts);

    await press(list.buttonsOf(place).remove);

    assert.deepEqual(
      list.scripts(),
      scripts.filter((_, at) => at !== place)
    );
    assert.deepEqual(
      list.listedNames(),
      scripts.filter((_, at) => at !== place).map(({ title }) => title)
    );
  });
}

test('in the settings window, a script added after an Edit was saved goes after the existing scripts', async () => {
  const list = await scriptListWith([NOTES, PAINT]);
  await press(list.buttonsOf(0).edit);
  await type('Title', 'Memo');
  await press(buttonNamed('Update'));

  await press(buttonNamed('Add New Application'));
  await type('Title', SHELL.title);
  await type('Shell command', SHELL.command);
  await press(buttonNamed('Add'));

  assert.deepEqual(list.scripts().slice(0, 2), [
    { ...NOTES, title: 'Memo' },
    PAINT,
  ]);
  assert.deepEqual(list.scripts().slice(2).map(withoutId), [SHELL]);
});

async function addThroughDialog(script: typeof SHELL) {
  await press(buttonNamed('Add New Application'));
  await type('Title', script.title);
  await type('Shell command', script.command);
  await press(buttonNamed('Add'));
}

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
  assert.equal(document.querySelectorAll('[role="dialog"]').length, 0);
}

test('in the settings window, a script added after an Edit was dismissed goes after the existing scripts', async () => {
  const list = await scriptListWith([NOTES, PAINT]);
  await press(list.buttonsOf(0).edit);
  await dismissDialog();

  await addThroughDialog(SHELL);

  assert.deepEqual(list.scripts().slice(0, 2), [NOTES, PAINT]);
  assert.deepEqual(list.scripts().slice(2).map(withoutId), [SHELL]);
});

test('in the settings window, a script is added also when the list already holds many', async () => {
  const many = Array.from({ length: 7 }, (_, at) => ({
    ...NOTES,
    id: `n${at}`,
    title: `Notes ${at}`,
  }));
  const list = await scriptListWith(many);

  await addThroughDialog(SHELL);

  assert.deepEqual(list.scripts().slice(0, 7), many);
  assert.deepEqual(list.scripts().slice(7).map(withoutId), [SHELL]);
  assert.deepEqual(list.listedNames(), [
    ...many.map(({ title }) => title),
    'Shell',
  ]);
});

test('in the settings window, Edit changes only that script among scripts of the same name', async () => {
  const twin = { ...NOTES, id: 'twin', args: ['other.txt'] };
  const list = await scriptListWith([NOTES, twin, PAINT]);

  await press(list.buttonsOf(1).edit);
  await type('Title', 'Memo');
  await press(buttonNamed('Update'));

  assert.deepEqual(list.scripts(), [NOTES, { ...twin, title: 'Memo' }, PAINT]);
});

test('in the settings window, Delete removes only that script among scripts of the same name', async () => {
  const twin = { ...NOTES, id: 'twin', args: ['other.txt'] };
  const list = await scriptListWith([NOTES, twin, PAINT]);

  await press(list.buttonsOf(1).remove);

  assert.deepEqual(list.scripts(), [NOTES, PAINT]);
});

test('in the settings window, Delete on the only script leaves no script', async () => {
  const list = await scriptListWith([NOTES]);

  await press(list.buttonsOf(0).remove);

  assert.deepEqual(list.scripts(), []);
  assert.deepEqual(list.listedNames(), []);
});

test('in the settings window, Delete removes only that script among scripts added one after another', async () => {
  const list = await scriptListWith([NOTES]);
  await addThroughDialog(SHELL);
  await addThroughDialog({ ...SHELL, title: 'Editor', command: 'code' });

  await press(list.buttonsOf(1).remove);

  assert.deepEqual(list.scripts()[0], NOTES);
  assert.deepEqual(list.scripts().slice(1).map(withoutId), [
    { ...SHELL, title: 'Editor', command: 'code' },
  ]);
});

test('in the settings window, Edit changes the command and the arguments the dialog was given', async () => {
  const list = await scriptListWith([NOTES, PAINT]);

  await press(list.buttonsOf(1).edit);
  await type('Shell command', 'code');
  await type('e.g.', '/q', 0);
  await press(buttonNamed('Add Argument'));
  await type('e.g.', '/new', -1);
  await press(buttonNamed('Update'));

  assert.deepEqual(list.scripts(), [
    NOTES,
    { ...PAINT, command: 'code', args: ['/q', PAINT.args[1], '/new'] },
  ]);
});

test('in the settings window, a new script keeps the arguments the dialog was given', async () => {
  const list = await scriptListWith([NOTES]);

  await press(buttonNamed('Add New Application'));
  await type('Title', 'Shell');
  await type('Shell command', 'pwsh');
  await press(buttonNamed('Add Argument'));
  await type('e.g.', '-NoLogo', -1);
  await press(buttonNamed('Add Argument'));
  await type('e.g.', '-NoExit', -1);
  await press(buttonNamed('Add'));

  assert.deepEqual(list.scripts().slice(1).map(withoutId), [
    { title: 'Shell', command: 'pwsh', args: ['-NoLogo', '-NoExit'] },
  ]);
});

import assert from 'node:assert/strict';
import { afterEach, beforeEach, test } from 'node:test';
import { configReducer } from '../src/ConfigReducer.tsx';
import { configService } from '../src/ConfigService.tsx';
import { defaultConfig } from '../src/defaults/default-config.ts';
import type { RootConfig, Theme } from '../src/types.ts';
import { emittedEvents } from './support/zebar-stub.mjs';

const STORAGE_KEY = 'overline-zebar-config';
const UNTOUCHED_DEFAULTS: RootConfig = structuredClone(defaultConfig);
const PRESET_COUNT = UNTOUCHED_DEFAULTS.app.themes.length;

const userTheme: Theme = {
  id: 'mine',
  name: 'Mine',
  colors: { '--background': '#101010' },
};

/** A full config as the app would have saved it, with `change` applied. */
function savedConfig(change: (config: RootConfig) => void = () => {}) {
  const config = structuredClone(UNTOUCHED_DEFAULTS);
  change(config);
  return config;
}

/** Replaces `localStorage` with one that holds `text` as the saved config. */
function startWithStorage(text: string | null) {
  const entries = new Map<string, string>();
  if (text !== null) entries.set(STORAGE_KEY, text);
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    writable: true,
    value: {
      getItem: (key: string) => entries.get(key) ?? null,
      setItem: (key: string, value: string) => void entries.set(key, value),
    },
  });
  emittedEvents.length = 0;
  return {
    saved: () => JSON.parse(entries.get(STORAGE_KEY) ?? 'null') as RootConfig,
    isEmpty: () => entries.size === 0,
  };
}

function startWithSaved(change?: (config: RootConfig) => void) {
  return startWithStorage(JSON.stringify(savedConfig(change)));
}

const themeIds = (config: RootConfig) => config.app.themes.map((t) => t.id);

beforeEach(() => {
  startWithSaved();
});

afterEach(() => {
  assert.deepEqual(defaultConfig, UNTOUCHED_DEFAULTS);
});

test('LOAD_CONFIG makes the given config the state and saves nothing', () => {
  const storage = startWithStorage(null);
  const incoming = savedConfig((c) => (c.app.radius = '2rem'));

  const state = configReducer(savedConfig(), {
    type: 'LOAD_CONFIG',
    config: incoming,
  });

  assert.equal(state, incoming);
  assert.equal(storage.isEmpty(), true);
  assert.deepEqual(emittedEvents, []);
});

test('SET_APP_SETTING saves the value and tells the other widgets', () => {
  const storage = startWithSaved();

  const state = configReducer(savedConfig(), {
    type: 'SET_APP_SETTING',
    key: 'radius',
    value: '1rem',
  });

  assert.equal(state.app.radius, '1rem');
  assert.equal(storage.saved().app.radius, '1rem');
  assert.deepEqual(emittedEvents, ['config-changed']);
});

test('SET_APP_SETTING builds on the saved config, not on the state it is given', () => {
  startWithSaved((c) => (c.app.fontFamily = 'Saved Font'));
  const staleState = savedConfig((c) => (c.app.fontFamily = 'Stale Font'));

  const state = configReducer(staleState, {
    type: 'SET_APP_SETTING',
    key: 'radius',
    value: '1rem',
  });

  assert.equal(state.app.fontFamily, 'Saved Font');
  assert.equal(staleState.app.radius, '0.5rem');
});

test('ADD_THEME puts the theme after the saved ones and saves it', () => {
  const storage = startWithSaved();

  const state = configReducer(savedConfig(), {
    type: 'ADD_THEME',
    theme: userTheme,
  });

  assert.equal(state.app.themes.length, PRESET_COUNT + 1);
  assert.deepEqual(state.app.themes.at(-1), userTheme);
  assert.deepEqual(storage.saved().app.themes.at(-1), userTheme);
  assert.deepEqual(emittedEvents, ['config-changed']);
});

test('ADD_THEME keeps themes saved by another widget that the state has not seen', () => {
  startWithSaved((c) => c.app.themes.push(userTheme));
  const stateWithoutUserTheme = savedConfig();
  const second: Theme = { id: 'second', name: 'Second', colors: {} };

  const state = configReducer(stateWithoutUserTheme, {
    type: 'ADD_THEME',
    theme: second,
  });

  assert.deepEqual(themeIds(state).slice(-2), ['mine', 'second']);
});

test('a theme added under a preset id is gone after the next load', () => {
  const impostor: Theme = { id: 'default', name: 'Mine', colors: {} };

  const state = configReducer(savedConfig(), {
    type: 'ADD_THEME',
    theme: impostor,
  });
  const reloaded = configService.loadConfig(true);

  assert.equal(themeIds(state).filter((id) => id === 'default').length, 2);
  assert.deepEqual(reloaded.app.themes, UNTOUCHED_DEFAULTS.app.themes);
});

test('UPDATE_THEME replaces the theme with the same id, in place', () => {
  const storage = startWithSaved((c) =>
    c.app.themes.push(userTheme, { id: 'other', name: 'Other', colors: {} })
  );
  const renamed: Theme = { ...userTheme, name: 'Renamed' };

  const state = configReducer(savedConfig(), {
    type: 'UPDATE_THEME',
    theme: renamed,
  });

  assert.deepEqual(themeIds(state).slice(-2), ['mine', 'other']);
  assert.deepEqual(state.app.themes.at(-2), renamed);
  assert.deepEqual(storage.saved().app.themes.at(-2), renamed);
  assert.deepEqual(configService.loadConfig(true).app.themes.at(-2), renamed);
});

test('UPDATE_THEME for an id no theme has changes no theme but still saves', () => {
  const storage = startWithSaved();

  const state = configReducer(savedConfig(), {
    type: 'UPDATE_THEME',
    theme: userTheme,
  });

  assert.deepEqual(state.app.themes, UNTOUCHED_DEFAULTS.app.themes);
  assert.deepEqual(storage.saved(), state);
  assert.deepEqual(emittedEvents, ['config-changed']);
});

test('a change to a preset theme lasts only until the next load', () => {
  const preset = UNTOUCHED_DEFAULTS.app.themes[0];
  const edited: Theme = { ...preset, name: 'Edited' };

  const state = configReducer(savedConfig(), {
    type: 'UPDATE_THEME',
    theme: edited,
  });
  const reloaded = configService.loadConfig(true);

  assert.equal(state.app.themes[0].name, 'Edited');
  assert.equal(reloaded.app.themes[0].name, preset.name);
});

test('DELETE_THEME removes the theme with that id and saves', () => {
  const storage = startWithSaved((c) => c.app.themes.push(userTheme));

  const state = configReducer(savedConfig(), {
    type: 'DELETE_THEME',
    themeId: 'mine',
  });

  assert.deepEqual(themeIds(state), themeIds(UNTOUCHED_DEFAULTS));
  assert.deepEqual(themeIds(storage.saved()), themeIds(UNTOUCHED_DEFAULTS));
  assert.deepEqual(emittedEvents, ['config-changed']);
});

test('a deleted preset theme is back after the next load', () => {
  const state = configReducer(savedConfig(), {
    type: 'DELETE_THEME',
    themeId: 'default',
  });
  const reloaded = configService.loadConfig(true);

  assert.equal(themeIds(state).includes('default'), false);
  assert.deepEqual(reloaded.app.themes, UNTOUCHED_DEFAULTS.app.themes);
});

test('deleting the theme in use leaves currentThemeId naming a theme that is gone', () => {
  startWithSaved((c) => {
    c.app.themes.push(userTheme);
    c.app.currentThemeId = 'mine';
  });

  const state = configReducer(savedConfig(), {
    type: 'DELETE_THEME',
    themeId: 'mine',
  });

  assert.equal(state.app.currentThemeId, 'mine');
  assert.equal(themeIds(state).includes('mine'), false);
});

test('UPDATE_WIDGET_SETTINGS changes the named keys and keeps the others', () => {
  const storage = startWithSaved();

  const state = configReducer(savedConfig(), {
    type: 'UPDATE_WIDGET_SETTINGS',
    widget: 'main',
    settings: { marginX: 8, showSystray: false },
  });

  const expected = savedConfig((c) => {
    c.widgets.main.marginX = 8;
    c.widgets.main.showSystray = false;
  });
  assert.deepEqual(state, expected);
  assert.deepEqual(storage.saved(), expected);
  assert.deepEqual(emittedEvents, ['config-changed']);
});

test('UPDATE_WIDGET_SETTINGS replaces a nested object whole', () => {
  const state = configReducer(savedConfig(), {
    type: 'UPDATE_WIDGET_SETTINGS',
    widget: 'main',
    settings: { providers: { cpu: false } },
  });

  assert.deepEqual(state.widgets.main.providers, { cpu: false });
});

test('SET_WIDGET_SETTING changes one key of one widget and saves', () => {
  const storage = startWithSaved();

  const state = configReducer(savedConfig(), {
    type: 'SET_WIDGET_SETTING',
    widget: 'main',
    key: 'paddingLeft',
    value: 12,
  });

  const expected = savedConfig((c) => (c.widgets.main.paddingLeft = 12));
  assert.deepEqual(state, expected);
  assert.deepEqual(storage.saved(), expected);
  assert.deepEqual(emittedEvents, ['config-changed']);
});

test('a setting for a widget the config does not have yet creates the widget', () => {
  const state = configReducer(savedConfig(), {
    type: 'SET_WIDGET_SETTING',
    widget: 'config-widget',
    key: 'lastTab',
    value: 'themes',
  });
  const several = configReducer(savedConfig(), {
    type: 'UPDATE_WIDGET_SETTINGS',
    widget: 'another-widget',
    settings: { a: 1 },
  });

  const widgets = (config: RootConfig) =>
    config.widgets as Record<string, unknown>;
  assert.deepEqual(widgets(state)['config-widget'], { lastTab: 'themes' });
  assert.deepEqual(widgets(several)['another-widget'], { a: 1 });
});

test('SET_WIDGET_VISIBILITY changes the state it is given and saves nothing', () => {
  const storage = startWithStorage(null);
  const before = savedConfig();

  const state = configReducer(before, {
    type: 'SET_WIDGET_VISIBILITY',
    widget: 'main',
    visible: false,
  });

  const expected = savedConfig();
  (expected.widgets.main as Record<string, unknown>).isVisible = false;
  assert.deepEqual(state, expected);
  assert.deepEqual(before, savedConfig());
  assert.equal(storage.isEmpty(), true);
  assert.deepEqual(emittedEvents, []);
});

test('an action of an unknown type returns the same state', () => {
  const before = savedConfig();

  const state = configReducer(before, { type: 'NOT_AN_ACTION' } as never);

  assert.equal(state, before);
});

test('saved text that is not JSON is replaced by the defaults', () => {
  const storage = startWithStorage('{"app": {"radius": "1rem"');

  const state = configReducer(savedConfig(), {
    type: 'ADD_THEME',
    theme: userTheme,
  });

  assert.deepEqual(
    state,
    savedConfig((c) => c.app.themes.push(userTheme))
  );
  assert.deepEqual(storage.saved(), state);
});

test('a saved config without an app section is replaced by the defaults', () => {
  const widgetsOnly = { version: 1, widgets: { main: { marginX: 8 } } };
  const storage = startWithStorage(JSON.stringify(widgetsOnly));

  const state = configReducer(savedConfig(), {
    type: 'DELETE_THEME',
    themeId: 'no-such-theme',
  });

  assert.deepEqual(state, UNTOUCHED_DEFAULTS);
  assert.equal(storage.saved().widgets.main.marginX, 0);
});

test('with nothing saved, SET_APP_SETTING also changes the built-in defaults', () => {
  startWithStorage(null);

  try {
    configReducer(savedConfig(), {
      type: 'SET_APP_SETTING',
      key: 'radius',
      value: '1rem',
    });

    assert.equal(defaultConfig.app.radius, '1rem');
  } finally {
    defaultConfig.app.radius = UNTOUCHED_DEFAULTS.app.radius;
  }
});

test('a setting for a widget the saved config lacks is written into the built-in defaults', () => {
  const builtIn = defaultConfig.widgets['script-launcher'];
  const untouched = UNTOUCHED_DEFAULTS.widgets['script-launcher'];
  startWithSaved((c) => {
    delete (c.widgets as Record<string, unknown>)['script-launcher'];
  });
  const applications = [{ id: 'a', title: 'A', command: 'a.exe' }];

  try {
    configReducer(savedConfig(), {
      type: 'SET_WIDGET_SETTING',
      widget: 'script-launcher',
      key: 'applications',
      value: applications,
    });

    assert.deepEqual(builtIn.applications, applications);
  } finally {
    builtIn.applications = untouched.applications;
  }
});

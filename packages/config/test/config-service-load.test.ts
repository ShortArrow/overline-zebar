import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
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

/** Replaces `localStorage` with one that holds `saved` as the saved config. */
function startWithSaved(saved: unknown) {
  const entries = new Map<string, string>();
  if (saved !== undefined) entries.set(STORAGE_KEY, JSON.stringify(saved));
  const writes: string[] = [];
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    writable: true,
    value: {
      getItem: (key: string) => entries.get(key) ?? null,
      setItem: (key: string, value: string) => {
        writes.push(key);
        entries.set(key, value);
      },
    },
  });
  emittedEvents.length = 0;
  return {
    writes,
    saved: () => JSON.parse(entries.get(STORAGE_KEY) ?? 'null') as RootConfig,
    replace: (next: unknown) => entries.set(STORAGE_KEY, JSON.stringify(next)),
  };
}

function fullConfig(change: (config: RootConfig) => void = () => {}) {
  const config = structuredClone(UNTOUCHED_DEFAULTS);
  change(config);
  return config;
}

afterEach(() => {
  assert.deepEqual(defaultConfig, UNTOUCHED_DEFAULTS);
});

test('with nothing saved, the defaults are returned, saved and announced', () => {
  const storage = startWithSaved(undefined);

  const config = configService.loadConfig(true);

  assert.deepEqual(config, UNTOUCHED_DEFAULTS);
  assert.deepEqual(storage.saved(), UNTOUCHED_DEFAULTS);
  assert.deepEqual(emittedEvents, ['config-changed']);
});

test('a saved config is returned without being written back', () => {
  const saved = fullConfig((c) => (c.app.radius = '1rem'));
  const storage = startWithSaved(saved);

  const config = configService.loadConfig(true);

  assert.deepEqual(config, saved);
  assert.deepEqual(storage.writes, []);
  assert.deepEqual(emittedEvents, []);
});

test('a second load returns the first result unless it is forced', () => {
  const storage = startWithSaved(fullConfig());
  const first = configService.loadConfig(true);
  storage.replace(fullConfig((c) => (c.app.radius = '1rem')));

  const cached = configService.loadConfig();
  const forced = configService.loadConfig(true);

  assert.equal(cached, first);
  assert.equal(cached.app.radius, '0.5rem');
  assert.equal(forced.app.radius, '1rem');
});

test('settings the saved config lacks come from the defaults', () => {
  startWithSaved({
    version: 1,
    app: { radius: '1rem', themes: [] },
    widgets: { main: { marginX: 8, providers: { cpu: false } } },
  });

  const config = configService.loadConfig(true);

  const expected = fullConfig((c) => {
    c.app.radius = '1rem';
    c.widgets.main.marginX = 8;
    c.widgets.main.providers.cpu = false;
  });
  assert.deepEqual(config, expected);
});

test('a setting the defaults do not know is kept', () => {
  startWithSaved(
    fullConfig((c) => {
      (c.app as Record<string, unknown>).futureSetting = 'kept';
    })
  );

  const config = configService.loadConfig(true);

  assert.equal((config.app as Record<string, unknown>).futureSetting, 'kept');
});

test('themes the user made follow the preset themes', () => {
  startWithSaved(
    fullConfig((c) => {
      c.app.themes = [userTheme, ...c.app.themes];
    })
  );

  const themes = configService.loadConfig(true).app.themes;

  assert.deepEqual(
    themes.slice(0, PRESET_COUNT),
    UNTOUCHED_DEFAULTS.app.themes
  );
  assert.deepEqual(themes.slice(PRESET_COUNT), [userTheme]);
});

test('a saved copy of a preset theme does not change the preset', () => {
  startWithSaved(
    fullConfig((c) => {
      c.app.themes[0] = {
        ...c.app.themes[0],
        name: 'Edited',
        colors: { '--background': '#ffffff' },
      };
    })
  );

  const themes = configService.loadConfig(true).app.themes;

  assert.deepEqual(themes, UNTOUCHED_DEFAULTS.app.themes);
});

test('a saved theme without an id gets one on load, and the id is not saved', () => {
  const storage = startWithSaved(
    fullConfig((c) => {
      c.app.themes.push({ name: 'No id', colors: {} } as unknown as Theme);
    })
  );

  const added = configService.loadConfig(true).app.themes.at(-1);

  assert.equal(added?.name, 'No id');
  assert.match(added?.id ?? '', /^[0-9a-z]+$/);
  assert.deepEqual(storage.writes, []);
  assert.equal('id' in (storage.saved().app.themes.at(-1) ?? {}), false);
});

test('a default threshold the user removed is back after a load', () => {
  startWithSaved(
    fullConfig((c) => {
      c.widgets.main.batteryThresholds = [
        { id: 'battery-1', min: 0, max: 50, labelColor: '--danger' },
        { id: 'mine', min: 50, max: 100, labelColor: '--text' },
      ];
    })
  );

  const thresholds =
    configService.loadConfig(true).widgets.main.batteryThresholds;

  assert.deepEqual(thresholds, [
    { id: 'battery-1', min: 0, max: 50, labelColor: '--danger' },
    { id: 'battery-2', min: 20, max: 60, labelColor: '--warning' },
    { id: 'battery-3', min: 60, max: 100, labelColor: '--text' },
    { id: 'mine', min: 50, max: 100, labelColor: '--text' },
  ]);
});

test('a saved list of plain values is kept where the default list is empty', () => {
  startWithSaved(
    fullConfig((c) => {
      (c.widgets.main as Record<string, unknown>).pinnedSystrayIcons = ['a'];
    })
  );
  const pinned = () =>
    (configService.loadConfig(true).widgets.main as Record<string, unknown>)
      .pinnedSystrayIcons;

  assert.deepEqual(pinned(), ['a']);
});

test('getAppSetting and getWidgetSetting read the loaded config', () => {
  startWithSaved(
    fullConfig((c) => {
      c.app.radius = '1rem';
      c.widgets.main.marginX = 8;
    })
  );
  configService.loadConfig(true);

  assert.equal(configService.getAppSetting('radius'), '1rem');
  assert.equal(configService.getWidgetSetting('main', 'marginX'), 8);
  assert.equal(
    configService.getWidgetSetting('main', 'no-such-key'),
    undefined
  );
  assert.equal(
    configService.getWidgetSetting('no-such-widget', 'x'),
    undefined
  );
});

test('saveConfig stores the config, announces it and makes it the loaded one', () => {
  const storage = startWithSaved(fullConfig());
  configService.loadConfig(true);
  const next = fullConfig((c) => (c.app.radius = '2rem'));

  configService.saveConfig(next);

  assert.deepEqual(storage.saved(), next);
  assert.deepEqual(emittedEvents, ['config-changed']);
  assert.equal(configService.loadConfig(), next);
});

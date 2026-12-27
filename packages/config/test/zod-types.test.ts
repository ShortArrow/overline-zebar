// Run with: pnpm --filter @overline-zebar/config test
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { RootConfigSchema } from '../src/zod-types.ts';

const app = {
  useAutoTiling: false,
  zebarWebsocketUri: 'ws://localhost:6123',
  themes: [{ id: 'default', name: 'Default', colors: { '--text': '#fff' } }],
  currentThemeId: 'default',
  radius: '0.5rem',
};

test('a config without the newer app settings gets their defaults', () => {
  const result = RootConfigSchema.parse({ version: 1, app, widgets: {} });

  assert.equal(result.app.windowEffect, 'acrylic');
  assert.equal(result.app.fontFamily, 'Geist Mono');
  assert.equal(result.app.systemThemeSync, false);
  assert.equal(result.app.lightThemeId, 'latte');
  assert.equal(result.app.darkThemeId, 'default');
});

test('an empty main widget section gets every default, providers included', () => {
  const result = RootConfigSchema.parse({
    version: 1,
    app,
    widgets: { main: {} },
  });

  assert.deepEqual(result.widgets.main, {
    mediaMaxWidth: '400',
    weatherThresholds: [],
    weatherUnit: 'celsius',
    weatherLatitude: null,
    weatherLongitude: null,
    pinnedSystrayIcons: [],
    showSystray: true,
    marginX: 0,
    paddingLeft: 4,
    paddingRight: 4,
    dynamicWorkspaceIndicator: false,
    timeFormat: 'EEE d MMM t',
    timeLocale: 'en-GB',
    providers: { cpu: true, memory: true, weather: true, battery: true },
    systemStatThresholds: [],
    batteryThresholds: [],
    useInlineStats: false,
  });
});

test('a provider the user turned off stays off and the rest default to on', () => {
  const result = RootConfigSchema.parse({
    version: 1,
    app,
    widgets: { main: { providers: { cpu: false } } },
  });

  assert.deepEqual(result.widgets.main?.providers, {
    cpu: false,
    memory: true,
    weather: true,
    battery: true,
  });
});

test('theme colors keep their keys and string values', () => {
  const colors = { '--text': '#fff', '--background': '#1e2228e0' };
  const result = RootConfigSchema.parse({
    version: 1,
    app: { ...app, themes: [{ id: 't', name: 'T', colors }] },
    widgets: {},
  });

  assert.deepEqual(result.app.themes[0].colors, colors);
});

test('a theme color that is not a string is rejected', () => {
  const result = RootConfigSchema.safeParse({
    version: 1,
    app: { ...app, themes: [{ id: 't', name: 'T', colors: { '--text': 1 } }] },
    widgets: {},
  });

  assert.equal(result.success, false);
});

test('keys the schema does not know are dropped', () => {
  const result = RootConfigSchema.parse({
    version: 1,
    app: { ...app, extra: true },
    widgets: { main: { extra: true } },
    extra: true,
  });

  assert.equal('extra' in result, false);
  assert.equal('extra' in result.app, false);
  assert.equal('extra' in (result.widgets.main ?? {}), false);
});

test('a config with a wrong type is rejected', () => {
  const result = RootConfigSchema.safeParse({ version: '1', app, widgets: {} });

  assert.equal(result.success, false);
});

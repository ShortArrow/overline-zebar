import assert from 'node:assert/strict';
import { afterEach, beforeEach, test } from 'node:test';
import { configService } from '../src/ConfigService.tsx';
import { defaultConfig } from '../src/defaults/default-config.ts';
import type { AllWidgetSettings, RootConfig } from '../src/types.ts';

const STORAGE_KEY = 'overline-zebar-config';
const SAVED_TEXT = JSON.stringify(defaultConfig);
const RESERVED_NAMES = ['__proto__', 'constructor', 'prototype'];

let entries: Map<string, string>;

/** Passes a name the type does not allow, as untyped code could. */
const asWidgetName = (name: string) => name as keyof AllWidgetSettings;

const savedText = () => entries.get(STORAGE_KEY);

beforeEach(() => {
  entries = new Map([[STORAGE_KEY, SAVED_TEXT]]);
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    writable: true,
    value: {
      getItem: (key: string) => entries.get(key) ?? null,
      setItem: (key: string, value: string) => void entries.set(key, value),
    },
  });
});

afterEach(() => {
  const everyObject = Object.prototype as Record<string, unknown>;
  const objectItself = Object as unknown as Record<string, unknown>;
  delete everyObject.leaked;
  delete objectItself.leaked;
});

for (const name of RESERVED_NAMES) {
  test(`a setting for a widget named ${name} reaches no other object and is not saved`, () => {
    const config = configService.updateWidgetSetting(
      asWidgetName(name),
      'leaked',
      true
    );

    assert.equal(({} as Record<string, unknown>).leaked, undefined);
    assert.equal(
      (Object as unknown as Record<string, unknown>).leaked,
      undefined
    );
    assert.deepEqual(config, JSON.parse(SAVED_TEXT) as RootConfig);
    assert.equal(savedText(), SAVED_TEXT);
  });

  test(`a setting whose key is ${name} leaves the widget as it was and is not saved`, () => {
    const config = configService.updateWidgetSetting('main', name, {
      leaked: true,
    });

    const main = config.widgets.main as unknown as Record<string, unknown>;
    assert.equal(main.leaked, undefined);
    assert.deepEqual(config, JSON.parse(SAVED_TEXT) as RootConfig);
    assert.equal(savedText(), SAVED_TEXT);
  });

  test(`several settings for a widget named ${name} are not saved`, () => {
    const config = configService.updateWidgetSettings(asWidgetName(name), {
      leaked: true,
    });

    assert.equal(({} as Record<string, unknown>).leaked, undefined);
    assert.deepEqual(config, JSON.parse(SAVED_TEXT) as RootConfig);
    assert.equal(savedText(), SAVED_TEXT);
  });
}

test('a setting with an ordinary widget name and key is still saved', () => {
  const config = configService.updateWidgetSetting('main', 'paddingLeft', 12);

  assert.equal(config.widgets.main.paddingLeft, 12);
  assert.equal(
    (JSON.parse(savedText() ?? 'null') as RootConfig).widgets.main.paddingLeft,
    12
  );
});

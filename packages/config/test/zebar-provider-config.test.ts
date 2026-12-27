// Run with: node --test packages/config/test/
//
// zebar parses every provider config with its own zod schemas before it
// asks the Zebar desktop app for data. These cases record the parsed config
// for each provider config the widgets pass, so that a change of the zod
// version zebar runs on cannot change what the desktop app is asked for.
//
// The glazewm provider is left out: creating it opens a WebSocket to
// GlazeWM, and its schema has no field besides `type`.
import assert from 'node:assert/strict';
import { test } from 'node:test';

// zebar reaches the desktop app through Tauri's bridge on `window`. This
// stand-in answers every call, so no provider reports an error and nothing
// leaves the process.
Object.assign(globalThis, {
  window: {
    __TAURI_INTERNALS__: {
      invoke: async () => 0,
      transformCallback: () => 0,
    },
  },
});
const zebar = await import('zebar');

const cases: [zebar.ProviderConfig, Record<string, unknown>][] = [
  [{ type: 'media' }, { type: 'media' }],
  [{ type: 'systray' }, { type: 'systray' }],
  [{ type: 'audio' }, { type: 'audio' }],
  [{ type: 'cpu' }, { type: 'cpu', refreshInterval: 5000 }],
  [{ type: 'memory' }, { type: 'memory', refreshInterval: 5000 }],
  [{ type: 'network' }, { type: 'network', refreshInterval: 5000 }],
  [{ type: 'battery' }, { type: 'battery', refreshInterval: 60000 }],
  [{ type: 'host' }, { type: 'host', refreshInterval: 60000 }],
  [{ type: 'disk' }, { type: 'disk', refreshInterval: 60000 }],
  [
    { type: 'date', formatting: 'EEE d MMM t', locale: 'en-GB' },
    {
      type: 'date',
      refreshInterval: 1000,
      timezone: 'local',
      locale: 'en-GB',
      formatting: 'EEE d MMM t',
    },
  ],
  [{ type: 'weather' }, { type: 'weather', refreshInterval: 3600000 }],
  [
    { type: 'weather', latitude: 51.5, longitude: -0.12 },
    {
      type: 'weather',
      latitude: 51.5,
      longitude: -0.12,
      refreshInterval: 3600000,
    },
  ],
];

for (const [given, parsed] of cases) {
  test(`${JSON.stringify(given)} reaches Zebar with its defaults filled in`, async () => {
    const provider = zebar.createProvider(given);

    assert.deepEqual(provider.config, parsed);
    await provider.stop();
  });
}

test('a provider config with an unknown type is rejected', () => {
  assert.throws(() =>
    zebar.createProvider({ type: 'nope' } as unknown as zebar.ProviderConfig)
  );
});

test('a refresh interval that is not a number is rejected', () => {
  assert.throws(() =>
    zebar.createProvider({
      type: 'cpu',
      refreshInterval: 'soon',
    } as unknown as zebar.ProviderConfig)
  );
});

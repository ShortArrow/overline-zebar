// Run with: node --test packages/config/test/
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseImportedConfig } from '../src/zod-types.ts';

const config = {
  version: 1,
  app: {
    useAutoTiling: false,
    zebarWebsocketUri: 'ws://localhost:6123',
    themes: [{ id: 'default', name: 'Default', colors: { '--text': '#fff' } }],
    currentThemeId: 'default',
    radius: '0.5rem',
  },
  widgets: {},
};

test('the text of a valid config file is imported with its defaults filled in', () => {
  const result = parseImportedConfig(JSON.stringify(config));

  assert.equal(result.success, true);
  assert.equal(result.success && result.data.app.windowEffect, 'acrylic');
  assert.deepEqual(result.success && result.data.app.themes, config.app.themes);
});

test('text that is not JSON is refused with an error', () => {
  const result = parseImportedConfig('{ not json');

  assert.equal(result.success, false);
  assert.ok(!result.success && result.error instanceof Error);
});

test('JSON that is not a config is refused with an error that names the field', () => {
  const result = parseImportedConfig(
    JSON.stringify({ ...config, version: '1' })
  );

  assert.equal(result.success, false);
  assert.match(String(!result.success && result.error.message), /version/);
});

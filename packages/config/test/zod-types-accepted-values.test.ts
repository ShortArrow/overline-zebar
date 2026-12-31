import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  LabelColorSchema,
  MainWidgetSettingsSchema,
  RootConfigSchema,
} from '../src/zod-types.ts';

const app = {
  useAutoTiling: false,
  zebarWebsocketUri: 'ws://localhost:6123',
  themes: [{ id: 'default', name: 'Default', colors: { '--text': '#fff' } }],
  currentThemeId: 'default',
  radius: '0.5rem',
};

function parseWithWidgets(widgets: Record<string, unknown>) {
  return RootConfigSchema.safeParse({ version: 1, app, widgets });
}

function rangeColored(labelColor: string) {
  return { id: 'range', min: 0, max: 10, labelColor };
}

for (const labelColor of ['--text', '--warning', '--danger']) {
  test(`a range colored ${labelColor} is accepted and kept`, () => {
    const result = parseWithWidgets({
      main: { weatherThresholds: [rangeColored(labelColor)] },
    });

    assert.equal(result.success, true);
    assert.deepEqual(result.data?.widgets.main?.weatherThresholds, [
      rangeColored(labelColor),
    ]);
  });
}

test('a range with a color that is not one of the three is rejected', () => {
  assert.deepEqual(
    LabelColorSchema.options.map((option) => option.value),
    ['--danger', '--warning', '--text']
  );
  for (const labelColor of ['--success', '']) {
    const result = parseWithWidgets({
      main: { weatherThresholds: [rangeColored(labelColor)] },
    });

    assert.equal(result.success, false, `"${labelColor}" was accepted`);
  }
});

for (const weatherUnit of ['celsius', 'fahrenheit']) {
  test(`the weather unit ${weatherUnit} is accepted and kept`, () => {
    const result = parseWithWidgets({ main: { weatherUnit } });

    assert.equal(result.success, true);
    assert.equal(result.data?.widgets.main?.weatherUnit, weatherUnit);
  });
}

test('a weather unit that is neither of the two is rejected', () => {
  assert.deepEqual(
    MainWidgetSettingsSchema.shape.weatherUnit
      .unwrap()
      .options.map((option) => option.value),
    ['celsius', 'fahrenheit']
  );
  for (const weatherUnit of ['kelvin', '']) {
    const result = parseWithWidgets({ main: { weatherUnit } });

    assert.equal(result.success, false, `"${weatherUnit}" was accepted`);
  }
});

test('a launcher script keeps its name and its shell command', () => {
  const script = {
    id: 'a',
    command: 'notepad',
    args: ['notes.txt'],
    title: 'Notes',
  };
  const result = parseWithWidgets({
    'script-launcher': { applications: [script] },
  });

  assert.equal(result.success, true);
  const [kept] = result.data?.widgets['script-launcher']?.applications ?? [];
  assert.equal(kept?.title, 'Notes');
  assert.equal(kept?.command, 'notepad');
});

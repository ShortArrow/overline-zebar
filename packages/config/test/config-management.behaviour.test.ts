// The scenarios are the rows of test/behaviour/config-management.md; a test's
// name is its row read as "Given …, when the person …, then …".
// test/behaviour-table.test.mjs holds the two together.
import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  type Action,
  ConfigDispatchContext,
  ConfigStateContext,
  configReducer,
} from '../src/ConfigReducer.tsx';
import { configService } from '../src/ConfigService.tsx';
import { defaultConfig } from '../src/defaults/default-config.ts';
import { useManageRootConfig } from '../src/hooks/useManageRootConfig.ts';
import type { RootConfig } from '../src/types.ts';

const STORAGE_KEY = 'overline-zebar-config';
const DEFAULTS_AS_SHIPPED: RootConfig = structuredClone(defaultConfig);

let stored: Map<string, string>;

beforeEach(() => {
  stored = new Map();
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    writable: true,
    value: {
      getItem: (key: string) => stored.get(key) ?? null,
      setItem: (key: string, value: string) => void stored.set(key, value),
    },
  });
});

/**
 * What the Config Management page works with, in a config widget opened for
 * the first time: the settings shown, the settings saved, and the page's three
 * actions. The page itself (file picker, download, messages) is not rendered.
 */
function configWidget() {
  let settings = structuredClone(configService.loadConfig(true));
  assert.deepEqual(settings, DEFAULTS_AS_SHIPPED);
  const apply = (action: Action) => {
    settings = configReducer(settings, action);
  };

  function configManagement() {
    let page: ReturnType<typeof useManageRootConfig> | undefined;
    function Probe() {
      page = useManageRootConfig();
      return null;
    }
    renderToStaticMarkup(
      createElement(
        ConfigStateContext.Provider,
        { value: settings },
        createElement(
          ConfigDispatchContext.Provider,
          { value: apply },
          createElement(Probe)
        )
      )
    );
    assert.ok(page);
    return page;
  }

  return {
    settings: () => settings,
    savedSettings: () =>
      JSON.parse(stored.get(STORAGE_KEY) ?? 'null') as RootConfig,
    changeRadius: (value: string) =>
      apply({ type: 'SET_APP_SETTING', key: 'radius', value }),
    changeTopbarMargin: (value: number) =>
      apply({
        type: 'SET_WIDGET_SETTING',
        widget: 'main',
        key: 'marginX',
        value,
      }),
    addTheme: (id: string) =>
      apply({
        type: 'ADD_THEME',
        theme: { id, name: id, colors: { '--background': '#101010' } },
      }),
    useTheme: (id: string) =>
      apply({ type: 'SET_APP_SETTING', key: 'currentThemeId', value: id }),
    setLauncherCommands: (applications: unknown[]) =>
      apply({
        type: 'UPDATE_WIDGET_SETTINGS',
        widget: 'script-launcher',
        settings: { applications },
      }),
    exportToFile: () => configManagement().exportConfig(),
    importFile: (text: string) => configManagement().importConfig(text),
    reset: () => configManagement().resetConfig(),
  };
}

// The download itself (ConfigManagement.tsx) is not exercised; this checks
// only the text it puts in the file.
test('Given current settings, when the person exports the settings, then a JSON file of the current settings downloads', () => {
  const widget = configWidget();
  widget.changeRadius('1.25rem');
  widget.changeTopbarMargin(12);

  const file = widget.exportToFile();

  assert.deepEqual(JSON.parse(file), widget.settings());
  assert.equal(JSON.parse(file).app.radius, '1.25rem');
  assert.equal(JSON.parse(file).widgets.main.marginX, 12);
});

test('Given a JSON file with settings, when the person loads the settings, then the settings are loaded', () => {
  const widget = configWidget();
  widget.changeRadius('1.25rem');
  widget.changeTopbarMargin(12);
  const file = widget.exportToFile();
  widget.changeRadius('0rem');
  widget.changeTopbarMargin(40);

  const result = widget.importFile(file);

  assert.equal(result.success, true);
  assert.deepEqual(widget.settings(), JSON.parse(file));
  assert.equal(widget.settings().app.radius, '1.25rem');
  assert.equal(widget.settings().widgets.main.marginX, 12);
  assert.deepEqual(widget.savedSettings(), widget.settings());
});

test('Given settings changed from their defaults, when the person resets the settings, then all settings return to their default values', () => {
  const widget = configWidget();
  widget.changeRadius('1.25rem');
  widget.changeTopbarMargin(12);
  widget.addTheme('mine');
  widget.useTheme('mine');
  widget.setLauncherCommands([]);
  assert.notDeepEqual(widget.settings().app, DEFAULTS_AS_SHIPPED.app);
  assert.notDeepEqual(widget.settings().widgets, DEFAULTS_AS_SHIPPED.widgets);

  widget.reset();

  assert.deepEqual(widget.settings(), DEFAULTS_AS_SHIPPED);
  assert.deepEqual(widget.savedSettings(), DEFAULTS_AS_SHIPPED);
  assert.deepEqual(configService.loadConfig(true), DEFAULTS_AS_SHIPPED);
});

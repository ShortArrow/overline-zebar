// README, Script Launcher: "When settings are imported or loaded, a script
// with an empty id or an id an earlier script already has gets a new id. The
// first script with an id keeps it, and no scripts are removed or reordered."
import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { configService } from '../src/ConfigService.tsx';
import { defaultConfig } from '../src/defaults/default-config.ts';
import type { LauncherCommand, RootConfig } from '../src/types.ts';
import { parseImportedConfig } from '../src/zod-types.ts';

const STORAGE_KEY = 'overline-zebar-config';

const script = (id: string, title: string): LauncherCommand => ({
  id,
  title,
  command: title.toLowerCase(),
  args: [`--${title}`],
  icon: 'Search',
});

function settingsWith(applications: LauncherCommand[]): string {
  return JSON.stringify({
    ...defaultConfig,
    widgets: { ...defaultConfig.widgets, 'script-launcher': { applications } },
  });
}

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

const scriptsOf = (config: RootConfig) =>
  config.widgets['script-launcher']?.applications ?? [];

function loaded(applications: LauncherCommand[]) {
  stored.set(STORAGE_KEY, settingsWith(applications));
  return scriptsOf(configService.loadConfig(true));
}

function imported(applications: LauncherCommand[]) {
  const result = parseImportedConfig(settingsWith(applications));
  assert.equal(result.success, true);
  return scriptsOf((result as { data: RootConfig }).data);
}

const withoutId = ({ title, command, args, icon }: LauncherCommand) => ({
  title,
  command,
  args,
  icon,
});

for (const [how, read] of [
  ['loaded', loaded],
  ['imported', imported],
] as const) {
  test(`${how} scripts that share an id all stay, in order, the later one under a new id`, () => {
    const given = [
      script('x', 'Notes'),
      script('y', 'Paint'),
      script('x', 'Shell'),
    ];

    const scripts = read(given);

    assert.deepEqual(scripts.map(withoutId), given.map(withoutId));
    assert.equal(scripts[0].id, 'x');
    assert.equal(scripts[1].id, 'y');
    assert.notEqual(scripts[2].id, '');
    assert.equal(new Set(scripts.map(({ id }) => id)).size, 3);
  });

  test(`${how} scripts with an empty id each get an id of their own`, () => {
    const given = [
      script('', 'Notes'),
      script('y', 'Paint'),
      script('', 'Shell'),
    ];

    const scripts = read(given);

    assert.deepEqual(scripts.map(withoutId), given.map(withoutId));
    assert.equal(scripts[1].id, 'y');
    assert.ok(scripts.every(({ id }) => id !== ''));
    assert.equal(new Set(scripts.map(({ id }) => id)).size, 3);
  });

  test(`${how} scripts that each have their own id keep it`, () => {
    const given = [script('x', 'Notes'), script('y', 'Paint')];

    assert.deepEqual(read(given), given);
  });
}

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

/** Makes the ids that are generated next come out as the given ones. */
function nextIds(
  t: { mock: { method: typeof test.mock.method } },
  ids: string[]
) {
  const numbers = ids.map((id) => parseInt(id, 36) / 36 ** id.length);
  t.mock.method(Math, 'random', () => numbers.shift() ?? 0.123456789);
}

test('a new id is never one that another script of the list has, before or after it', (t) => {
  nextIds(t, ['i', 'x', '9']);

  const scripts = loaded([
    script('x', 'Notes'),
    script('x', 'Paint'),
    script('i', 'Shell'),
  ]);

  assert.deepEqual(
    scripts.map(({ id }) => id),
    ['x', '9', 'i']
  );
});

test('two scripts in need of an id do not get the same one', (t) => {
  nextIds(t, ['i', 'i', '9']);

  const scripts = loaded([script('', 'Notes'), script('', 'Paint')]);

  assert.deepEqual(
    scripts.map(({ id }) => id),
    ['i', '9']
  );
});

test('three scripts that share an id end up under three ids', () => {
  const scripts = loaded([
    script('x', 'Notes'),
    script('x', 'Paint'),
    script('x', 'Shell'),
  ]);

  assert.equal(scripts[0].id, 'x');
  assert.equal(new Set(scripts.map(({ id }) => id)).size, 3);
  assert.deepEqual(
    scripts.map(({ title }) => title),
    ['Notes', 'Paint', 'Shell']
  );
});

test('the ids given on one load are the ids found on the next', () => {
  const first = loaded([
    script('x', 'Notes'),
    script('x', 'Paint'),
    script('', 'Shell'),
  ]);

  const second = scriptsOf(configService.loadConfig(true));

  assert.deepEqual(second, first);
});

test('a stored script without an id gets one', () => {
  const { id: _, ...noId } = script('x', 'Notes');

  const scripts = loaded([noId as LauncherCommand, script('y', 'Paint')]);

  assert.equal(typeof scripts[0].id, 'string');
  assert.notEqual(scripts[0].id, '');
  assert.notEqual(scripts[0].id, 'y');
  assert.equal(scripts[0].title, 'Notes');
});

test('stored scripts that are not scripts at all are left alone, and so are the other settings', () => {
  for (const applications of [[null, script('x', 'Notes')], 'none', null]) {
    stored.set(
      STORAGE_KEY,
      JSON.stringify({
        ...defaultConfig,
        app: { ...defaultConfig.app, radius: '77px' },
        widgets: { 'script-launcher': { applications } },
      })
    );

    const settings = configService.loadConfig(true);
    assert.equal(settings.app.radius, '77px');
    assert.deepEqual(
      settings.widgets['script-launcher']?.applications,
      applications
    );
  }
});

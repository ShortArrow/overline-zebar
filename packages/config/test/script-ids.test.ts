// README, Script Launcher: "When settings are imported or loaded, a script
// with an empty id or an id an earlier script already has gets a new id. The
// first script with an id keeps it, and no scripts are removed or reordered."
import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { configService } from '../src/ConfigService.tsx';
import { defaultConfig } from '../src/defaults/default-config.ts';
import type { LauncherCommand, RootConfig } from '../src/types.ts';
import { parseImportedConfig } from '../src/zod-types.ts';
import { emittedEvents } from './support/zebar-stub.mjs';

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
let writes: number;
let refuseWrites: boolean;
/** What another widget does to storage right after this one read it. */
let afterNextRead: (() => void) | null;

beforeEach(() => {
  stored = new Map();
  writes = 0;
  refuseWrites = false;
  afterNextRead = null;
  emittedEvents.length = 0;
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    writable: true,
    value: {
      getItem: (key: string) => {
        const value = stored.get(key) ?? null;
        const then = afterNextRead;
        afterNextRead = null;
        then?.();
        return value;
      },
      setItem: (key: string, value: string) => {
        writes += 1;
        if (refuseWrites) throw new Error('storage is full');
        stored.set(key, value);
      },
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

/** Saved settings a person changed in many places, with two scripts sharing an id. */
function customSettingsWith(applications: unknown[]) {
  return {
    ...defaultConfig,
    note: 'a key this version does not know',
    app: {
      ...defaultConfig.app,
      radius: '77px',
      themes: [
        ...defaultConfig.app.themes,
        { name: 'mine', colors: { '--background': '#101010' } },
      ],
    },
    widgets: {
      main: { ...defaultConfig.widgets.main, marginX: 12 },
      'script-launcher': { applications, extra: true },
    },
  };
}

test('giving ids changes only the ids in what is saved, in one write, and tells no other widget', () => {
  const saved = customSettingsWith([
    { ...script('x', 'Notes'), extra: 1 },
    { ...script('x', 'Paint'), extra: 2 },
  ]);
  stored.set(STORAGE_KEY, JSON.stringify(saved));

  const scripts = scriptsOf(configService.loadConfig(true));

  assert.equal(writes, 1);
  assert.deepEqual(emittedEvents, []);
  const after = JSON.parse(stored.get(STORAGE_KEY) ?? 'null');
  assert.deepEqual(after.widgets['script-launcher'].applications, scripts);
  assert.deepEqual(scripts[1], { ...script(scripts[1].id, 'Paint'), extra: 2 });
  after.widgets['script-launcher'].applications[1].id = 'x';
  assert.deepEqual(after, saved);
});

test('scripts that each have their own id are loaded without a write', () => {
  stored.set(
    STORAGE_KEY,
    JSON.stringify(
      customSettingsWith([script('x', 'Notes'), script('y', 'Paint')])
    )
  );
  const before = stored.get(STORAGE_KEY);

  configService.loadConfig(true);

  assert.equal(writes, 0);
  assert.equal(stored.get(STORAGE_KEY), before);
});

test('when storage refuses the write, the settings are loaded all the same', () => {
  const saved = customSettingsWith([
    script('x', 'Notes'),
    script('x', 'Paint'),
  ]);
  stored.set(STORAGE_KEY, JSON.stringify(saved));
  refuseWrites = true;

  const settings = configService.loadConfig(true);

  assert.equal(settings.app.radius, '77px');
  assert.deepEqual(
    scriptsOf(settings).map(({ title }) => title),
    ['Notes', 'Paint']
  );
  assert.equal(stored.get(STORAGE_KEY), JSON.stringify(saved));
});

test('saved settings without any widget are loaded as they are', () => {
  stored.set(
    STORAGE_KEY,
    JSON.stringify({
      version: defaultConfig.version,
      app: { ...defaultConfig.app, radius: '77px' },
    })
  );

  const settings = configService.loadConfig(true);

  assert.equal(settings.app.radius, '77px');
  assert.deepEqual(scriptsOf(settings), []);
  assert.equal(writes, 0);
});

test('an id is never empty, also when the generator comes up with nothing', (t) => {
  const numbers = [0, 0.5];
  t.mock.method(Math, 'random', () => numbers.shift() ?? 0.25);

  const scripts = loaded([script('x', 'Notes'), script('x', 'Paint')]);

  assert.equal(scripts[1].id, 'i');
});

test('an id that is a number or missing counts as no id, and what else the script holds stays', () => {
  const scripts = loaded([
    { ...script('x', 'Notes'), id: 7, extra: [1, [2]] } as never,
    script('7', 'Paint'),
  ]);

  assert.equal(typeof scripts[0].id, 'string');
  assert.notEqual(scripts[0].id, '');
  assert.notEqual(scripts[0].id, '7');
  assert.deepEqual((scripts[0] as never as { extra: unknown }).extra, [1, [2]]);
  assert.equal(scripts[1].id, '7');
});

test('a script that is the only one and has an empty id gets an id, and the id is saved', () => {
  const scripts = loaded([script('', 'Notes')]);

  assert.notEqual(scripts[0].id, '');
  assert.equal(scripts[0].title, 'Notes');
  const saved = JSON.parse(stored.get(STORAGE_KEY) ?? 'null');
  assert.equal(
    saved.widgets['script-launcher'].applications[0].id,
    scripts[0].id
  );
});

test('ids that differ only in case or in spaces around them are different ids', () => {
  const scripts = loaded([
    script('x', 'Notes'),
    script('X', 'Paint'),
    script('x ', 'Terminal'),
    script(' ', 'Editor'),
  ]);

  assert.deepEqual(
    scripts.map(({ id }) => id),
    ['x', 'X', 'x ', ' ']
  );
  assert.equal(writes, 0);
});

test('a list inside the list of scripts is left as it is', () => {
  const inner = [{ id: 'x' }];
  const scripts = loaded([script('x', 'Notes'), inner as never]);

  assert.deepEqual(scripts[1], inner);
  assert.equal(scripts[0].id, 'x');
});

test('new ids are not written over what another widget saved in the meantime', () => {
  const saved = customSettingsWith([
    script('x', 'Notes'),
    script('x', 'Paint'),
  ]);
  const savedByTheOther = JSON.stringify({
    ...saved,
    app: { ...saved.app, radius: '5px' },
  });
  stored.set(STORAGE_KEY, JSON.stringify(saved));
  afterNextRead = () => stored.set(STORAGE_KEY, savedByTheOther);

  const scripts = scriptsOf(configService.loadConfig(true));

  assert.deepEqual(
    scripts.map(({ title }) => title),
    ['Notes', 'Paint']
  );
  assert.equal(stored.get(STORAGE_KEY), savedByTheOther);
  assert.equal(writes, 0);
});

test('an id that is null, true or false counts as no id', () => {
  const scripts = loaded([
    { ...script('x', 'Notes'), id: null } as never,
    { ...script('x', 'Paint'), id: true } as never,
    { ...script('x', 'Terminal'), id: false } as never,
  ]);

  for (const { id } of scripts) {
    assert.equal(typeof id, 'string');
    assert.notEqual(id, '');
  }
  assert.equal(new Set(scripts.map(({ id }) => id)).size, 3);
});

test('import still refuses a file in which a script has no id or a number as id', () => {
  const { id: _id, ...withoutId } = script('x', 'Notes');
  const withNumber = { ...script('x', 'Notes'), id: 7 };

  for (const refused of [withoutId, withNumber]) {
    const result = parseImportedConfig(settingsWith([refused as never]));
    assert.equal(result.success, false);
  }
});

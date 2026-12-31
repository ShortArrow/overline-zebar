// Run with: pnpm test
//
// A behaviour table (test/behaviour/*.md) has one row per thing a person does
// with the widgets, taken from a sentence of README.md. The row read as
// "Given <Given>, when the person <When the person>, then <Then>" is the name
// of the test that acts it out, in a file named *.behaviour.test.ts in the
// test folder of a package or a widget. A row without its test is a promise
// nobody checks; a behaviour test without its row checks something the README
// never promised.
//
// The names are read from the source, so a behaviour test has to be written
// as `test('name', () => {` at the start of a line: no `it`, no `describe`, no
// `test.skip`, no options, and `test` taken from node:test under its own name.
// Anything else fails here instead of going unseen. Text in a comment that
// looks like such a call is counted as one.
import assert from 'node:assert/strict';
import { globSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const root = new URL('..', import.meta.url);
const read = (path) => readFileSync(new URL(path, root), 'utf8');
const filesMatching = (pattern) =>
  globSync(pattern, { cwd: fileURLToPath(root) }).map((path) =>
    path.replaceAll('\\', '/')
  );

function scenarioNamesIn(table) {
  const rows = table.split('\n').filter((line) => line.startsWith('|'));
  return rows.slice(2).map((row) => {
    const [, given, when, then] = row
      .split('|')
      .slice(1, -1)
      .map((cell) => cell.trim());
    return `Given ${given}, when the person ${when}, then ${then}`;
  });
}

function testNamesIn(source) {
  return [...source.matchAll(TEST_CALL)].map((match) => match[2]);
}

function testCallsIn(source) {
  return source.match(/(?<![\w.])(?:test|it|describe)(?:\.\w+)?\s*\(/g) ?? [];
}

const HOOKS = ['beforeEach', 'afterEach', 'before', 'after'];

/** What a file takes from node:test besides `test` and the set-up hooks. */
function otherTestRunnerImportsIn(source) {
  return [...source.matchAll(/import\s*([^;]*?)\s*from\s*'node:test'/g)]
    .flatMap((match) => match[1].replace(/[{}]/g, '').split(','))
    .map((name) => name.trim())
    .filter((name) => name !== '' && name !== 'test' && !HOOKS.includes(name));
}

const TEST_CALL = /^test\(\s*(['"`])(.*?)\1,\s*(?:async\s*)?\(/gm;

/**
 * How often a file mentions `test` or node:test outside the calls this check
 * reads and outside comments. One mention of each is the import; any more is
 * a second way to reach `test`.
 */
function mentionsOfTestIn(source) {
  const code = source
    .replace(TEST_CALL, '')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\/\/.*$/gm, '');
  return {
    test: (code.match(/(?<![\w.:'"/-])test(?![\w'":/-])/g) ?? []).length,
    module: code.split('node:test').length - 1,
  };
}

const rows = filesMatching('test/behaviour/*.md').flatMap((path) =>
  scenarioNamesIn(read(path))
);
const testFiles = filesMatching(
  '{packages,widgets}/*/test/**/*.behaviour.test.{ts,tsx}'
);
const tests = testFiles.flatMap((path) => testNamesIn(read(path)));

test('every test in a behaviour file is written the way this check reads', () => {
  for (const path of testFiles) {
    const source = read(path);
    assert.equal(testCallsIn(source).length, testNamesIn(source).length, path);
    assert.deepEqual(otherTestRunnerImportsIn(source), [], path);
    assert.deepEqual(mentionsOfTestIn(source), { test: 1, module: 1 }, path);
  }
});

test('every row of a behaviour table has a behaviour test of that name', () => {
  assert.notEqual(rows.length, 0, 'no behaviour table has a row');
  assert.deepEqual(
    rows.filter((row) => !tests.includes(row)),
    []
  );
});

test('every behaviour test has a row in a behaviour table', () => {
  assert.notEqual(tests.length, 0, 'no behaviour test was found');
  assert.deepEqual(
    tests.filter((name) => !rows.includes(name)),
    []
  );
});

test('no two rows and no two behaviour tests share a name', () => {
  assert.equal(new Set(rows).size, rows.length);
  assert.equal(new Set(tests).size, tests.length);
});

// Run with: node --test packages/config/test/
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { deepMerge } from '../src/utils/deepMerge.ts';

test('a key the source does not have keeps the target value', () => {
  assert.deepEqual(deepMerge({ a: 1, b: 2 }, { b: 3 }), { a: 1, b: 3 });
});

test('undefined in the source does not overwrite, null does', () => {
  const target: { a: number | null; b: number | null } = { a: 1, b: 2 };

  assert.deepEqual(deepMerge(target, { a: undefined, b: null }), {
    a: 1,
    b: null,
  });
});

test('nested objects are merged key by key without changing the target', () => {
  const target = { app: { radius: '4px', font: 'Inter' } };

  const result = deepMerge(target, { app: { radius: '8px' } } as typeof target);

  assert.deepEqual(result, { app: { radius: '8px', font: 'Inter' } });
  assert.deepEqual(target, { app: { radius: '4px', font: 'Inter' } });
});

test('a list item with the id of a target item is merged into it in place', () => {
  const target = {
    list: [
      { id: 'a', min: 0, max: 10 },
      { id: 'b', min: 10, max: 20 },
    ],
  };

  const result = deepMerge(target, {
    list: [{ id: 'b', max: 99 }],
  } as unknown as typeof target);

  assert.deepEqual(result.list, [
    { id: 'a', min: 0, max: 10 },
    { id: 'b', min: 10, max: 99 },
  ]);
});

test('a list item with a new id is appended after the target items', () => {
  const result = deepMerge({ list: [{ id: 'a' }] }, { list: [{ id: 'z' }] });

  assert.deepEqual(result.list, [{ id: 'a' }, { id: 'z' }]);
});

test('a target list item the source left out is still in the result', () => {
  const result = deepMerge({ list: [{ id: 'a' }, { id: 'b' }] }, { list: [] });

  assert.deepEqual(result.list, [{ id: 'a' }, { id: 'b' }]);
});

test('list items without a string id are appended, equal ones included', () => {
  const result = deepMerge(
    { names: ['a', 'b'], rows: [{ id: 1 }] },
    { names: ['b'], rows: [{ id: 1 }] }
  );

  assert.deepEqual(result.names, ['a', 'b', 'b']);
  assert.deepEqual(result.rows, [{ id: 1 }, { id: 1 }]);
});

test('a source value of another shape replaces the target value', () => {
  const target: Record<string, unknown> = { list: [1], obj: { a: 1 }, n: 1 };

  const result = deepMerge(target, { list: 'x', obj: [2], n: { b: 2 } });

  assert.deepEqual(result, { list: 'x', obj: [2], n: { b: 2 } });
});

test('a __proto__ key from parsed JSON does not reach Object.prototype', () => {
  const source = JSON.parse('{"__proto__": {"polluted": "yes"}}');

  deepMerge({ a: 1 }, source);

  assert.equal(({} as Record<string, unknown>).polluted, undefined);
  assert.equal(Object.hasOwn(Object.prototype, 'polluted'), false);
});

test('a __proto__ key from parsed JSON is left out of the result', () => {
  const source = JSON.parse('{"__proto__": {"polluted": "yes"}}');

  const result = deepMerge({ a: 1 }, source) as Record<string, unknown>;

  assert.equal(result.polluted, undefined);
  assert.equal(Object.getPrototypeOf(result), Object.prototype);
  assert.deepEqual(Object.keys(result), ['a']);
});

test('a __proto__ key inside a nested object or a list item is left out too', () => {
  const source = JSON.parse(
    '{"app": {"__proto__": {"polluted": "yes"}}, "list": [{"id": "a", "__proto__": {"polluted": "yes"}}]}'
  );

  const result = deepMerge(
    { app: { radius: '4px' }, list: [{ id: 'a' }] },
    source
  ) as { app: Record<string, unknown>; list: Record<string, unknown>[] };

  assert.equal(result.app.polluted, undefined);
  assert.equal(Object.getPrototypeOf(result.app), Object.prototype);
  assert.equal(result.list[0].polluted, undefined);
  assert.equal(Object.getPrototypeOf(result.list[0]), Object.prototype);
});

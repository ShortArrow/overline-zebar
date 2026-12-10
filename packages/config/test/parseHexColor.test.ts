// Run with: node --test packages/config/test/
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseHexColor } from '../src/utils/parseHexColor.ts';

test('#rrggbb gives the three channels and full opacity', () => {
  assert.deepEqual(parseHexColor('#ff8000'), [255, 128, 0, 255]);
});

test('#rrggbbaa gives the alpha channel as well', () => {
  assert.deepEqual(parseHexColor('#ff800080'), [255, 128, 0, 128]);
  assert.deepEqual(parseHexColor('#00000000'), [0, 0, 0, 0]);
});

test('upper-case digits are read like lower-case ones', () => {
  assert.deepEqual(parseHexColor('#FF8000'), [255, 128, 0, 255]);
});

test('text that is not a hex color is still read two characters at a time', () => {
  assert.deepEqual(parseHexColor('red'), [0xed, NaN, NaN, 255]);
  assert.deepEqual(parseHexColor(''), [NaN, NaN, NaN, 255]);
});

test('the three-digit shorthand is not expanded', () => {
  assert.deepEqual(parseHexColor('#fa0'), [250, 0, NaN, 255]);
});

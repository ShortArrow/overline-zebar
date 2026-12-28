import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  stripAlpha,
  withDerivedThemeColors,
} from '../src/utils/theme-colors.ts';

test('stripAlpha drops the alpha channel of #rrggbbaa', () => {
  assert.equal(stripAlpha('#1e2228e0'), '#1e2228');
  assert.equal(stripAlpha('#00000000'), '#000000');
});

test('stripAlpha keeps the leading zero of a channel below 16', () => {
  assert.equal(stripAlpha('#090b0fff'), '#090b0f');
});

test('stripAlpha writes #rrggbb back in lower case', () => {
  assert.equal(stripAlpha('#1e2228'), '#1e2228');
  assert.equal(stripAlpha('#FF8000'), '#ff8000');
});

test('stripAlpha returns text it cannot read as it came', () => {
  assert.equal(stripAlpha('red'), 'red');
  assert.equal(stripAlpha('#fa0'), '#fa0');
  assert.equal(stripAlpha('rgba(30, 34, 40, 0.88)'), 'rgba(30, 34, 40, 0.88)');
  assert.equal(stripAlpha(''), '');
});

test('--surface is --background without its alpha', () => {
  const colors = { '--background': '#1e2228e0', '--text': '#edeef0' };

  assert.deepEqual(withDerivedThemeColors(colors), {
    '--background': '#1e2228e0',
    '--text': '#edeef0',
    '--surface': '#1e2228',
  });
});

test('the color map passed in is left as it was', () => {
  const colors = { '--background': '#1e2228e0' };

  const derived = withDerivedThemeColors(colors);

  assert.notEqual(derived, colors);
  assert.deepEqual(colors, { '--background': '#1e2228e0' });
});

test('a --surface the theme already has is replaced', () => {
  const derived = withDerivedThemeColors({
    '--background': '#1e2228e0',
    '--surface': '#ffffff',
  });

  assert.equal(derived['--surface'], '#1e2228');
});

test('without a --background the same map comes back and has no --surface', () => {
  const missing = { '--text': '#edeef0' };
  const empty = { '--background': '' };

  assert.equal(withDerivedThemeColors(missing), missing);
  assert.equal(withDerivedThemeColors(empty), empty);
  assert.equal('--surface' in missing, false);
});

test('a --background that is not hex gives a --surface that is as transparent', () => {
  const derived = withDerivedThemeColors({
    '--background': 'rgba(30, 34, 40, 0.5)',
  });

  assert.equal(derived['--surface'], 'rgba(30, 34, 40, 0.5)');
});

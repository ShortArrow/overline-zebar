import assert from 'node:assert/strict';
import { test } from 'node:test';
import { generateThemeFromColor } from '../src/utils/theme-generator.ts';

test('a dark base color gets lighter surfaces and light text', () => {
  const { colors } = generateThemeFromColor('#000000');

  assert.deepEqual(colors, {
    '--background': '#000000ff',
    '--background-deeper': '#141414',
    '--border': '#292929',
    '--button': '#141414',
    '--button-border': '#3d3d3d',
    '--primary': '#000000',
    '--primary-border': '#292929',
    '--primary-text': '#ffffff',
    '--text': '#b3b3b3',
    '--text-muted': 'rgba(179, 179, 179, 0.8)',
    '--icon': '#b3b3b3',
    '--success': '#a3b38c',
    '--danger': '#bf616a',
    '--warning': '#d08770',
  });
});

test('a light base color gets darker surfaces and dark text', () => {
  const { colors } = generateThemeFromColor('#ffffff');

  assert.deepEqual(colors, {
    '--background': '#ffffffff',
    '--background-deeper': '#ebebeb',
    '--border': '#d6d6d6',
    '--button': '#ebebeb',
    '--button-border': '#c2c2c2',
    '--primary': '#ffffff',
    '--primary-border': '#d6d6d6',
    '--primary-text': '#000000',
    '--text': '#4d4d4d',
    '--text-muted': 'rgba(77, 77, 77, 0.8)',
    '--icon': '#4d4d4d',
    '--success': '#a3b38c',
    '--danger': '#bf616a',
    '--warning': '#d08770',
  });
});

test('the text takes a tint of the base color and the icon a nearby hue', () => {
  const { colors } = generateThemeFromColor('#1e3a5f');

  assert.equal(colors['--text'], '#bcc4cf');
  assert.equal(colors['--icon'], '#bcc1cf');
});

test('when no tint is readable on the base color the text is black or white', () => {
  const { colors } = generateThemeFromColor('#808080');

  assert.equal(colors['--text'], '#000000');
  assert.equal(colors['--text-muted'], 'rgba(0, 0, 0, 0.8)');
});

test('the alpha of the base color stays in --background only', () => {
  const { colors } = generateThemeFromColor('#1e222880');

  assert.equal(colors['--background'], '#1e222880');
  assert.equal(colors['--primary'], '#1e222880');
  assert.equal(colors['--background-deeper'].length, 7);
  assert.equal(colors['--border'].length, 7);
});

test('--primary is the base color as it was typed', () => {
  assert.equal(generateThemeFromColor('RED').colors['--primary'], 'RED');
  assert.equal(
    generateThemeFromColor('RED').colors['--background'],
    '#ff0000ff'
  );
});

test('text that is not a color is treated as black and kept as --primary', () => {
  const { colors } = generateThemeFromColor('not a color');

  assert.equal(colors['--background'], '#000000ff');
  assert.equal(colors['--primary'], 'not a color');
});

test('the theme is named after the base color and gets a new id each time', () => {
  const first = generateThemeFromColor('#000000');
  const second = generateThemeFromColor('#000000');

  assert.equal(first.name, 'Generated Theme - #000000');
  assert.match(first.id, /^[0-9a-z]+$/);
  assert.notEqual(first.id, second.id);
});

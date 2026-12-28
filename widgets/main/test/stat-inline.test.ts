import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { Threshold } from '@overline-zebar/config';
import { StatInline } from '../src/components/stat/components/StatInline.tsx';

const thresholds: Threshold[] = [
  { id: 'a', min: 0, max: 70, labelColor: '--text' },
  { id: 'b', min: 70, max: 85, labelColor: '--warning' },
  { id: 'c', min: 85, max: 100, labelColor: '--danger' },
];

/** The CSS color the stat is drawn in, or undefined when none is set. */
function colorOf(stat: string, threshold?: Threshold[]) {
  const html = renderToStaticMarkup(
    createElement(StatInline, { Icon: null, stat, threshold })
  );
  return /style="color:([^"]*)"/.exec(html)?.[1];
}

test('the stat takes the color of the range its number falls in', () => {
  assert.equal(colorOf('12%', thresholds), 'var(--text)');
  assert.equal(colorOf('77%', thresholds), 'var(--warning)');
  assert.equal(colorOf('93%', thresholds), 'var(--danger)');
});

test('both ends of a range belong to it', () => {
  assert.equal(colorOf('0%', thresholds), 'var(--text)');
  assert.equal(colorOf('100%', thresholds), 'var(--danger)');
});

test('a number on the edge of two ranges takes the earlier one', () => {
  assert.equal(colorOf('70%', thresholds), 'var(--text)');
  assert.equal(colorOf('85%', thresholds), 'var(--warning)');
});

test('a number outside every range has no color of its own', () => {
  assert.equal(colorOf('101%', thresholds), undefined);
  assert.equal(colorOf('-1%', thresholds), undefined);
});

test('a temperature below zero keeps its sign', () => {
  const frost: Threshold[] = [
    { id: 'cold', min: -40, max: 0, labelColor: '--danger' },
    { id: 'mild', min: 1, max: 40, labelColor: '--text' },
  ];

  assert.equal(colorOf('-5°C', frost), 'var(--danger)');
  assert.equal(colorOf('5°C', frost), 'var(--text)');
});

test('only the first number in the text is read', () => {
  assert.equal(colorOf('90% of 10', thresholds), 'var(--danger)');
});

test('text without a number has no color of its own', () => {
  assert.equal(colorOf('n/a', thresholds), undefined);
});

test('without ranges the stat has no color of its own', () => {
  assert.equal(colorOf('93%'), undefined);
  assert.equal(colorOf('93%', []), undefined);
});

test('the text of the stat is shown as it came', () => {
  const html = renderToStaticMarkup(
    createElement(StatInline, { Icon: null, stat: '21°C' })
  );

  assert.match(html, />21°C</);
});

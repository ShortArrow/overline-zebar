import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { Threshold } from '@overline-zebar/config';
import { StatRing } from '../src/components/stat-ring/StatRing.tsx';

const WARN_FROM_50_TO_60: Threshold[] = [
  { id: 'warn', min: 50, max: 60, labelColor: '--warning' },
];

function labelColorOf(stat: string) {
  const html = renderToStaticMarkup(
    createElement(StatRing, { Icon: null, stat, threshold: WARN_FROM_50_TO_60 })
  );
  return /class="[^"]*\b(text-[a-z]+)"/.exec(html)?.[1];
}

test('a temperature just outside a range does not get the color of the range', () => {
  assert.equal(labelColorOf('50°C'), 'text-warning');
  assert.equal(labelColorOf('60°C'), 'text-warning');
  assert.notEqual(labelColorOf('49°C'), 'text-warning');
  assert.notEqual(labelColorOf('61°C'), 'text-warning');
});

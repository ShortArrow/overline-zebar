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

test('a range colors the values at both of its ends', () => {
  assert.equal(labelColorOf('50%'), 'text-warning');
  assert.equal(labelColorOf('60%'), 'text-warning');
});

test('a value just outside a range keeps the usual color', () => {
  assert.equal(labelColorOf('49%'), 'text-text');
  assert.equal(labelColorOf('61%'), 'text-text');
});

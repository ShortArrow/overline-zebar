import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { Threshold } from '@overline-zebar/config';
import { StatRing } from '../src/components/stat-ring/StatRing.tsx';

const RING_LENGTH = 2 * Math.PI * 36;

function render(stat: string, threshold?: Threshold[]) {
  return renderToStaticMarkup(
    createElement(StatRing, { Icon: null, stat, threshold })
  );
}

/** The classes that color the label and the filled part of the ring. */
function colorsOf(stat: string, threshold?: Threshold[]) {
  const html = render(stat, threshold);
  return {
    text: /class="[^"]*\b(text-[a-z]+)"/.exec(html)?.[1],
    stroke: /class="(stroke-(?!background)[a-z]+)"/.exec(html)?.[1],
  };
}

/** How much of the ring is filled, from 0 (empty) to 1 (full). */
function filledPartOf(stat: string) {
  const offset = Number(/stroke-dashoffset="([^"]*)"/.exec(render(stat))?.[1]);
  return 1 - offset / RING_LENGTH;
}

function near(actual: number, expected: number) {
  assert.ok(
    Math.abs(actual - expected) < 1e-9,
    `${actual} is not near ${expected}`
  );
}

test('without ranges of its own the ring warns from 71 and alarms from 86', () => {
  assert.deepEqual(colorsOf('70%'), {
    text: 'text-text',
    stroke: 'stroke-success',
  });
  assert.deepEqual(colorsOf('71%'), {
    text: 'text-warning',
    stroke: 'stroke-warning',
  });
  assert.deepEqual(colorsOf('85%'), {
    text: 'text-warning',
    stroke: 'stroke-warning',
  });
  assert.deepEqual(colorsOf('86%'), {
    text: 'text-danger',
    stroke: 'stroke-danger',
  });
});

test('the ranges it is given replace the usual ones', () => {
  const strict: Threshold[] = [
    { id: 'a', min: 0, max: 10, labelColor: '--text' },
    { id: 'b', min: 11, max: 100, labelColor: '--danger' },
  ];

  assert.equal(colorsOf('50%', strict).stroke, 'stroke-danger');
  assert.equal(colorsOf('50%').stroke, 'stroke-success');
});

test('a number outside every range is drawn as a normal one', () => {
  assert.deepEqual(colorsOf('150%'), {
    text: 'text-text',
    stroke: 'stroke-success',
  });
});

test('an empty list of ranges draws every number as a normal one', () => {
  assert.deepEqual(colorsOf('99%', []), {
    text: 'text-text',
    stroke: 'stroke-success',
  });
});

test('a range with a color the ring has no classes for is drawn as a normal one', () => {
  const unknown = [
    { id: 'a', min: 0, max: 100, labelColor: '--icon' },
  ] as unknown as Threshold[];

  assert.deepEqual(colorsOf('50%', unknown), {
    text: 'text-text',
    stroke: 'stroke-success',
  });
});

test('the ring is filled by the number as a percentage', () => {
  near(filledPartOf('0%'), 0);
  near(filledPartOf('25%'), 0.25);
  near(filledPartOf('100%'), 1);
});

test('only the first number in the text is read', () => {
  near(filledPartOf('25% of 90'), 0.25);
  assert.equal(colorsOf('25% of 90').stroke, 'stroke-success');
});

test('text without a number is an empty ring in the normal color', () => {
  near(filledPartOf('n/a'), 0);
  assert.equal(colorsOf('n/a').stroke, 'stroke-success');
});

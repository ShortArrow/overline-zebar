import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import type { RefObject } from 'react';
// @ts-expect-error -- the stand-in for `zebar` that the test loader maps in
import { windowSize } from '../../../packages/config/test/support/zebar-stub.mjs';
import {
  calculateWidgetPlacementFromLeft,
  calculateWidgetPlacementFromRight,
} from '../src/utils/calculateWidgetPlacement.tsx';

const POPUP = { width: 400, height: 200 };

/** A ref to an element that covers `left` to `right` of the page. */
function chipAt(left: number, right: number) {
  return {
    current: { getBoundingClientRect: () => ({ left, right }) },
  } as RefObject<HTMLElement>;
}

function showPage(page: { width: number; scrolledBy: number }) {
  Object.assign(globalThis, {
    window: { scrollX: page.scrolledBy },
    document: { documentElement: { scrollWidth: page.width } },
  });
}

beforeEach(() => {
  showPage({ width: 1920, scrolledBy: 0 });
  Object.assign(windowSize, { width: 1920, height: 40 });
});

test('a popup opened from the right lines up with the right edge of its chip', async () => {
  const placement = await calculateWidgetPlacementFromRight(
    chipAt(1700, 1900),
    POPUP
  );

  assert.equal(placement.anchor, 'top_right');
  assert.equal(placement.offsetX, '-20px');
});

test('a popup opened from the left lines up with the left edge of its chip', async () => {
  const placement = await calculateWidgetPlacementFromLeft(
    chipAt(12, 60),
    POPUP
  );

  assert.equal(placement.anchor, 'top_left');
  assert.equal(placement.offsetX, '12px');
});

test('a popup opened from the left can be moved left by a number of pixels', async () => {
  const placement = await calculateWidgetPlacementFromLeft(
    chipAt(12, 60),
    POPUP,
    8
  );

  assert.equal(placement.offsetX, '4px');
});

test('a page scrolled sideways moves the popup with its chip', async () => {
  showPage({ width: 2400, scrolledBy: 300 });

  const fromRight = await calculateWidgetPlacementFromRight(
    chipAt(1700, 1900),
    POPUP
  );
  const fromLeft = await calculateWidgetPlacementFromLeft(
    chipAt(12, 60),
    POPUP
  );

  assert.equal(fromRight.offsetX, '-200px');
  assert.equal(fromLeft.offsetX, '312px');
});

test('the popup opens 6 pixels under the bar', async () => {
  windowSize.height = 52;

  const fromRight = await calculateWidgetPlacementFromRight(
    chipAt(1700, 1900),
    POPUP
  );
  const fromLeft = await calculateWidgetPlacementFromLeft(
    chipAt(12, 60),
    POPUP
  );

  assert.equal(fromRight.offsetY, '58px');
  assert.equal(fromLeft.offsetY, '58px');
});

test('the popup has the size it was asked for, on the primary monitor', async () => {
  const size = { width: 320, height: 240 };

  const fromRight = await calculateWidgetPlacementFromRight(
    chipAt(1700, 1900),
    size
  );
  const fromLeft = await calculateWidgetPlacementFromLeft(chipAt(12, 60), size);

  for (const placement of [fromRight, fromLeft]) {
    assert.equal(placement.width, '320px');
    assert.equal(placement.height, '240px');
    assert.deepEqual(placement.monitorSelection, { type: 'primary' });
  }
});

test('the popup does not reserve space at the screen edge', async () => {
  windowSize.height = 52;

  const fromRight = await calculateWidgetPlacementFromRight(
    chipAt(1700, 1900),
    POPUP
  );
  const fromLeft = await calculateWidgetPlacementFromLeft(
    chipAt(12, 60),
    POPUP
  );

  for (const placement of [fromRight, fromLeft]) {
    assert.deepEqual(placement.dockToEdge, {
      enabled: false,
      edge: 'top',
      windowMargin: '52px',
    });
  }
});

test('a chip that is not on the page yet counts as the left edge', async () => {
  const missing = { current: null } as RefObject<HTMLElement>;

  const fromRight = await calculateWidgetPlacementFromRight(missing, POPUP);
  const fromLeft = await calculateWidgetPlacementFromLeft(missing, POPUP);

  assert.equal(fromRight.offsetX, '-1920px');
  assert.equal(fromLeft.offsetX, '0px');
});

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { formatMsToHumanDuration } from '../src/utils/time.ts';

const SECOND = 1000;
const MINUTE = 60 * SECOND;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

test('under a minute is shown in seconds', () => {
  assert.equal(formatMsToHumanDuration(0), '0s');
  assert.equal(formatMsToHumanDuration(59 * SECOND), '59s');
});

test('a part of a second is dropped', () => {
  assert.equal(formatMsToHumanDuration(999), '0s');
  assert.equal(formatMsToHumanDuration(1999), '1s');
});

test('from one minute on, the seconds are left out', () => {
  assert.equal(formatMsToHumanDuration(MINUTE), '1m');
  assert.equal(formatMsToHumanDuration(MINUTE + 59 * SECOND), '1m');
  assert.equal(formatMsToHumanDuration(59 * MINUTE + 59 * SECOND), '59m');
});

test('from one hour on, hours and minutes are shown', () => {
  assert.equal(formatMsToHumanDuration(HOUR), '1h 0m');
  assert.equal(formatMsToHumanDuration(2 * HOUR + 5 * MINUTE), '2h 5m');
  assert.equal(formatMsToHumanDuration(23 * HOUR + 59 * MINUTE), '23h 59m');
});

test('from one day on, days, hours and minutes are shown', () => {
  assert.equal(formatMsToHumanDuration(DAY), '1d 0h 0m');
  assert.equal(formatMsToHumanDuration(DAY + 30 * MINUTE), '1d 0h 30m');
  assert.equal(
    formatMsToHumanDuration(12 * DAY + 3 * HOUR + 4 * MINUTE + 5 * SECOND),
    '12d 3h 4m'
  );
});

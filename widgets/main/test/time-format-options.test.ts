import assert from 'node:assert/strict';
import { test } from 'node:test';
import { timeFormatOptions } from '../src/utils/timeFormatOptions.ts';

const HOUR_AND_MINUTE = { hour: 'numeric', minute: 'numeric' };

test('hour and minute are shown whatever the format says', () => {
  assert.deepEqual(timeFormatOptions(''), HOUR_AND_MINUTE);
  assert.deepEqual(timeFormatOptions('HH:mm'), HOUR_AND_MINUTE);
});

test('the usual format shows a short weekday, the day and a short month', () => {
  assert.deepEqual(timeFormatOptions('EEE d MMM t'), {
    ...HOUR_AND_MINUTE,
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });
});

test('each letter turns on its own part', () => {
  assert.deepEqual(timeFormatOptions('E'), {
    ...HOUR_AND_MINUTE,
    weekday: 'short',
  });
  assert.deepEqual(timeFormatOptions('d'), {
    ...HOUR_AND_MINUTE,
    day: 'numeric',
  });
  assert.deepEqual(timeFormatOptions('M'), {
    ...HOUR_AND_MINUTE,
    month: 'short',
  });
  assert.deepEqual(timeFormatOptions('y'), {
    ...HOUR_AND_MINUTE,
    year: 'numeric',
  });
  assert.deepEqual(timeFormatOptions('s'), {
    ...HOUR_AND_MINUTE,
    second: 'numeric',
  });
});

test('a small h or an a asks for the 12-hour clock', () => {
  assert.deepEqual(timeFormatOptions('h:mm'), {
    ...HOUR_AND_MINUTE,
    hour12: true,
  });
  assert.deepEqual(timeFormatOptions('H:mm a'), {
    ...HOUR_AND_MINUTE,
    hour12: true,
  });
});

test('a capital H leaves the clock to the locale', () => {
  assert.equal('hour12' in timeFormatOptions('HH:mm'), false);
});

test('the case of a letter matters', () => {
  assert.deepEqual(timeFormatOptions('e D m Y S'), HOUR_AND_MINUTE);
});

test('a month is short however many letters ask for it', () => {
  assert.equal(timeFormatOptions('MMMM').month, 'short');
  assert.equal(timeFormatOptions('M').month, 'short');
});

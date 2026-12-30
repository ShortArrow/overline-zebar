import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { DateOutput } from 'zebar';

// The config package asks the browser for the system colour scheme as soon as
// it is loaded, so the browser's answer has to be in place before the import.
Object.defineProperty(globalThis, 'window', {
  value: { matchMedia: () => ({ matches: false }) },
  configurable: true,
});
const { defaultConfig } = await import('@overline-zebar/config');
const { ConfigStateContext, ConfigDispatchContext } = await import(
  '@overline-zebar/config/src/ConfigReducer.tsx'
);
const { TimeDisplay } = await import('../src/components/TimeDisplay.tsx');

const PROVIDER_REPORT: DateOutput = {
  new: new Date(2001, 1, 3, 4, 5, 6),
  now: new Date(2001, 1, 3, 4, 5, 6).getTime(),
  iso: new Date(2001, 1, 3, 4, 5, 6).toISOString(),
  formatted: 'what the provider formatted',
};

function clockShown(
  settings: { timeFormat?: string; timeLocale?: string },
  dateOutput: DateOutput | null
) {
  const state = {
    ...defaultConfig,
    widgets: {
      ...defaultConfig.widgets,
      main: { ...defaultConfig.widgets.main, ...settings },
    },
  };
  const markup = renderToStaticMarkup(
    createElement(
      ConfigStateContext.Provider,
      { value: state },
      createElement(
        ConfigDispatchContext.Provider,
        { value: () => {} },
        createElement(TimeDisplay, { dateOutput })
      )
    )
  );
  return /^<div[^>]*>([^<]*)<\/div>$/.exec(markup)?.[1];
}

test('an empty format counts as the usual one, so the provider formats the clock', () => {
  assert.equal(
    clockShown({ timeFormat: '' }, PROVIDER_REPORT),
    'what the provider formatted'
  );
});

test('an empty locale counts as the usual one, so the provider formats the clock', () => {
  assert.equal(
    clockShown({ timeLocale: '' }, PROVIDER_REPORT),
    'what the provider formatted'
  );
});

test('before the provider reports, the clock shows now as weekday, day, month and time', () => {
  const now = new Date();
  const shown = clockShown({}, null);
  const day = String(now.getDate());
  const weekday = new Intl.DateTimeFormat('en-GB', { weekday: 'short' }).format(
    now
  );
  const month = new Intl.DateTimeFormat('en-GB', { month: 'short' }).format(
    now
  );

  assert.match(
    shown ?? '',
    new RegExp(`^${weekday} ${day} ${month} \\d\\d:\\d\\d$`)
  );
});

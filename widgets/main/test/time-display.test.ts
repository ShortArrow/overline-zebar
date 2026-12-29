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

// 3 February 2001, 04:05:06 in the zone the test runs in.
const A_PAST_MOMENT = new Date(2001, 1, 3, 4, 5, 6);

function dateOutputAt(moment: Date): DateOutput {
  return {
    new: moment,
    now: moment.getTime(),
    iso: moment.toISOString(),
    formatted: 'what the provider formatted',
  };
}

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
  return withoutTags(markup);
}

// One pass can leave a tag behind when the text between two tags itself looks
// like a tag, so the removal repeats until nothing more comes out.
function withoutTags(markup: string): string {
  let text = markup;
  let before: string;
  do {
    before = text;
    text = text.replace(/<[^>]+>/g, '');
  } while (text !== before);
  return text;
}

test('with the usual format and locale the clock shows what the provider formatted', () => {
  assert.equal(
    clockShown({}, dateOutputAt(A_PAST_MOMENT)),
    'what the provider formatted'
  );
});

test('with a format of its own the clock shows the moment the provider reported', () => {
  assert.equal(
    clockShown({ timeFormat: 'HH:mm:ss' }, dateOutputAt(A_PAST_MOMENT)),
    '04:05:06'
  );
});

test('with a locale of its own the clock shows the moment the provider reported', () => {
  assert.equal(
    clockShown({ timeLocale: 'en-US' }, dateOutputAt(A_PAST_MOMENT)),
    'Sat Feb 3 4:05 AM'
  );
});

test('each new report from the provider changes a clock that shows seconds', () => {
  const oneSecondLater = new Date(A_PAST_MOMENT.getTime() + 1000);

  assert.equal(
    clockShown({ timeFormat: 'HH:mm:ss' }, dateOutputAt(oneSecondLater)),
    '04:05:07'
  );
});

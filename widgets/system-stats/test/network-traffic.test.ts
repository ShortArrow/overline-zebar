import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { NetworkTraffic } from 'zebar';
import Traffic from '../src/components/network/components/Traffic.tsx';

function size(iecValue: number, iecUnit: string) {
  return { bytes: 0, siValue: 0, siUnit: 'B', iecValue, iecUnit };
}

/** The text of each card, by its title. */
function cardsOf(traffic: NetworkTraffic | null) {
  const markup = renderToStaticMarkup(createElement(Traffic, { traffic }));
  const text = markup.replace(/<svg.*?<\/svg>/g, '').replace(/<[^>]+>/g, '|');
  const parts = text.split('|').filter((part) => part !== '');
  return Object.fromEntries(
    ['Received', 'Transmit', 'Total Received', 'Total Transmit'].map(
      (title) => [title, parts[parts.indexOf(title) + 1]]
    )
  );
}

test('each amount is shown in binary units with two decimals', () => {
  const traffic: NetworkTraffic = {
    received: size(1.234, 'KiB'),
    transmitted: size(2, 'MiB'),
    totalReceived: size(3.456, 'GiB'),
    totalTransmitted: size(0, 'B'),
  };

  assert.deepEqual(cardsOf(traffic), {
    Received: '1.23 KiB',
    Transmit: '2.00 MiB',
    'Total Received': '3.46 GiB',
    'Total Transmit': '0.00 B',
  });
});

test('an amount that is missing is shown as N/A', () => {
  const traffic = {
    received: null,
    transmitted: size(2, 'MiB'),
    totalReceived: size(3, 'GiB'),
    totalTransmitted: size(4, 'B'),
  } as unknown as NetworkTraffic;

  assert.equal(cardsOf(traffic).Received, 'N/A');
});

test('without traffic to report nothing is drawn', () => {
  assert.equal(
    renderToStaticMarkup(createElement(Traffic, { traffic: null })),
    ''
  );
});

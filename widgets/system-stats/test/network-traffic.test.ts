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

/** A shown amount as its number and its unit; how many decimals it has is left open. */
function amount(shown: string | undefined) {
  const [value, unit] = (shown ?? '').split(' ');
  return { value: Number(value), unit };
}

test('each card shows its own amount in the binary unit it was reported in', () => {
  const cards = cardsOf({
    received: size(1.5, 'KiB'),
    transmitted: size(2, 'MiB'),
    totalReceived: size(3.5, 'GiB'),
    totalTransmitted: size(0, 'B'),
  });

  assert.deepEqual(amount(cards.Received), { value: 1.5, unit: 'KiB' });
  assert.deepEqual(amount(cards.Transmit), { value: 2, unit: 'MiB' });
  assert.deepEqual(amount(cards['Total Received']), {
    value: 3.5,
    unit: 'GiB',
  });
  assert.deepEqual(amount(cards['Total Transmit']), { value: 0, unit: 'B' });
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

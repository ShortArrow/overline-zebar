import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { NetworkInterface } from 'zebar';
import InterfaceDetails from '../src/components/network/components/InterfaceDetails.tsx';

/** The receive and transmit speeds as the card shows them. */
function speedsShown(
  receiveSpeed: number | null,
  transmitSpeed: number | null
) {
  const iface = {
    name: 'eth0',
    friendlyName: 'Ethernet',
    description: 'A network card',
    type: 'ethernet',
    receiveSpeed,
    transmitSpeed,
    macAddress: null,
    ipv4Addresses: [],
    ipv6Addresses: [],
    dnsServers: [],
  } as unknown as NetworkInterface;
  const markup = renderToStaticMarkup(
    createElement(InterfaceDetails, { iface })
  );
  const parts = markup
    .replace(/<svg.*?<\/svg>/g, '')
    .replace(/<[^>]+>/g, '|')
    .split('|')
    .filter((part) => part !== '');
  return [
    parts[parts.indexOf('Receive') + 1],
    parts[parts.indexOf('Transmit') + 1],
  ];
}

test('a speed is given in bytes a second and shown in bits a second', () => {
  assert.deepEqual(speedsShown(125_000, 12_500_000), [
    '1.00 Mbps',
    '100.00 Mbps',
  ]);
});

test('the unit steps down below a million and below a thousand bits a second', () => {
  assert.deepEqual(speedsShown(125, 124_999), ['1.00 Kbps', '999.99 Kbps']);
  assert.deepEqual(speedsShown(1, 124), ['8.00 bps', '992.00 bps']);
});

test('a speed that is missing or below zero is shown as N/A', () => {
  assert.deepEqual(speedsShown(null, -1), ['N/A', 'N/A']);
});

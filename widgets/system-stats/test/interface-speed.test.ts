import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { NetworkInterface } from 'zebar';
import InterfaceDetails from '../src/components/network/components/InterfaceDetails.tsx';

/**
 * The receive and transmit speeds as the card shows them, as number and
 * unit; how many decimals the number has is left open.
 *
 * Zebar passes on the link speeds of the `netdev` crate, which are in bits
 * a second.
 */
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
  return ['Receive', 'Transmit'].map((title) => {
    const [value, unit] = (parts[parts.indexOf(title) + 1] ?? '').split(' ');
    return { value: Number(value), unit };
  });
}

test('a gigabit link is shown as 1000 Mbps and a 100 megabit link as 100 Mbps', () => {
  assert.deepEqual(speedsShown(1_000_000_000, 100_000_000), [
    { value: 1000, unit: 'Mbps' },
    { value: 100, unit: 'Mbps' },
  ]);
});

test('a link that reports a speed of zero is shown as zero, not as unknown', () => {
  assert.deepEqual(speedsShown(0, 0), [
    { value: 0, unit: 'Mbps' },
    { value: 0, unit: 'Mbps' },
  ]);
});

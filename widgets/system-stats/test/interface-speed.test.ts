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

/** Shown speeds as number and unit; how many decimals they have is left open. */
function speeds(receiveSpeed: number, transmitSpeed: number) {
  return speedsShown(receiveSpeed, transmitSpeed).map((shown) => {
    const [value, unit] = (shown ?? '').split(' ');
    return { value: Number(value), unit };
  });
}

test('a speed is given in bytes a second and shown in bits a second', () => {
  assert.deepEqual(speeds(125_000, 12_500_000), [
    { value: 1, unit: 'Mbps' },
    { value: 100, unit: 'Mbps' },
  ]);
});

test('the unit steps down below a million and below a thousand bits a second', () => {
  assert.deepEqual(speeds(125, 62_500), [
    { value: 1, unit: 'Kbps' },
    { value: 500, unit: 'Kbps' },
  ]);
  assert.deepEqual(speeds(1, 124), [
    { value: 8, unit: 'bps' },
    { value: 992, unit: 'bps' },
  ]);
});

test('a speed that is missing or below zero is shown as N/A', () => {
  assert.deepEqual(speedsShown(null, -1), ['N/A', 'N/A']);
});

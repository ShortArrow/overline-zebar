/**
 * Gives a test a page to act in: importing this module puts a simulated
 * browser page (jsdom) on the globals, so React can really draw into
 * `document` and a test can send it clicks.
 *
 * The page has no layout: sizes and positions are all zero, so only what is
 * in the page and what an event does can be tested with it.
 *
 * `window.matchMedia` answers that the system colour scheme is light.
 *
 * Import it before anything that loads React's DOM renderer.
 */
import { JSDOM } from 'jsdom';

const { window } = new JSDOM('<!doctype html><html><body></body></html>', {
  url: 'http://localhost/',
  pretendToBeVisual: true,
});

window.matchMedia = () => ({
  matches: false,
  addEventListener() {},
  removeEventListener() {},
});

for (const name of Object.getOwnPropertyNames(window)) {
  if (!(name in globalThis)) {
    Object.defineProperty(globalThis, name, {
      configurable: true,
      get: () => window[name],
    });
  }
}
// The page itself, and the names Node also has that the tests have needed
// from the page so far. Others Node has (CustomEvent, Blob, File,
// AbortController and more) are still Node's own.
const PAGE_OWN = [
  'window',
  'document',
  'navigator',
  'Event',
  'localStorage',
  'sessionStorage',
];
for (const name of PAGE_OWN) {
  Object.defineProperty(globalThis, name, {
    configurable: true,
    get: () => window[name],
  });
}

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

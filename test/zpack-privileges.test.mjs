// Run with: node --test test/
//
// Zebar joins the arguments of a shell call with a space and allows the
// call when a privilege's argsRegex matches anywhere in that string
// (regex::Regex::is_match). RegExp.prototype.test stands in for it here;
// the patterns use only syntax the two engines share.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const pack = JSON.parse(
  readFileSync(new URL('../zpack.json', import.meta.url), 'utf8')
);

function shellCommandsOf(widgetName) {
  const widget = pack.widgets.find((w) => w.name === widgetName);
  assert.ok(widget, `zpack.json has no widget named ${widgetName}`);
  return widget.privileges.shellCommands;
}

function allows(widgetName, program, args) {
  return shellCommandsOf(widgetName).some(
    (privilege) =>
      privilege.program === program &&
      (privilege.argsRegex === ''
        ? args === ''
        : new RegExp(privilege.argsRegex).test(args))
  );
}

test('main may start a shutdown and abort it, as its power button does', () => {
  assert.equal(allows('main', 'shutdown', '/s'), true);
  assert.equal(allows('main', 'shutdown', '/a'), true);
});

test('main may not run shutdown with any other arguments', () => {
  for (const args of ['', '/r', '/s /f /t 0', '/a /s', '/m \\host /s', 'x/s']) {
    assert.equal(allows('main', 'shutdown', args), false, `"${args}"`);
  }
});

test('only main may run a shell command', () => {
  for (const widget of pack.widgets.filter((w) => w.name !== 'main')) {
    assert.deepEqual(widget.privileges.shellCommands, [], widget.name);
  }
});

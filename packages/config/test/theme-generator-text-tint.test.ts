import assert from 'node:assert/strict';
import { test } from 'node:test';
import tinycolor from 'tinycolor2';
import { generateThemeFromColor } from '../src/utils/theme-generator.ts';

const READABLE = 5.5;

/** White with the given share of the base color mixed in, as the text gets it on a dark base. */
function whiteTintedBy(baseColor: string, percent: number) {
  return tinycolor.mix('white', baseColor, percent);
}

function contrastOn(baseColor: string, text: tinycolor.Instance) {
  return tinycolor.readability(baseColor, text);
}

// Each base color is a blue on which the next stronger tint is too faint.
const STRONGEST_READABLE_TINT: [baseColor: string, percent: number][] = [
  ['#0000d7', 25],
  ['#0000eb', 20],
  ['#0019ff', 15],
  ['#0037ff', 10],
  ['#0046ff', 5],
];

for (const [baseColor, percent] of STRONGEST_READABLE_TINT) {
  test(`on ${baseColor} the text is white with ${percent}% of the base color`, () => {
    const { colors } = generateThemeFromColor(baseColor);

    assert.ok(
      contrastOn(baseColor, whiteTintedBy(baseColor, percent + 5)) < READABLE
    );
    assert.equal(
      colors['--text'],
      whiteTintedBy(baseColor, percent).toHexString()
    );
  });
}

test('a tint whose contrast is only just 5.5 is still taken', () => {
  const baseColor = '#0000d2';
  const strongestTint = whiteTintedBy(baseColor, 30);
  const { colors } = generateThemeFromColor(baseColor);

  assert.ok(contrastOn(baseColor, strongestTint) < 5.6);
  assert.equal(colors['--text'], strongestTint.toHexString());
});

test('when no tint is readable on a dark base color the text is white', () => {
  const { colors } = generateThemeFromColor('#0050fa');

  assert.equal(colors['--text'], '#ffffff');
});

test('the icon is the text color turned 10 degrees around the color wheel', () => {
  const { colors } = generateThemeFromColor('#000078');

  assert.equal(colors['--text'], '#b3b3d7');
  assert.equal(colors['--icon'], '#b9b3d7');
});

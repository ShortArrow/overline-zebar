import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  Cloud,
  CloudDrizzle,
  CloudLightning,
  CloudMoon,
  CloudRain,
  CloudSnow,
  CloudSun,
  Moon,
  Sun,
} from 'lucide-react';
import type { WeatherOutput } from 'zebar';
import { getWeatherIcon } from '../src/utils/weatherIcons.tsx';

function iconFor(status: string) {
  return getWeatherIcon({ status } as WeatherOutput, 'size-3.5').type;
}

test('a clear sky is a sun by day and a moon by night', () => {
  assert.equal(iconFor('clear_day'), Sun);
  assert.equal(iconFor('clear_night'), Moon);
});

test('a cloudy sky keeps the sun or the moon behind the cloud', () => {
  assert.equal(iconFor('cloudy_day'), CloudSun);
  assert.equal(iconFor('cloudy_night'), CloudMoon);
});

test('rain is drizzle when light and rain when heavy, day or night', () => {
  assert.equal(iconFor('light_rain_day'), CloudDrizzle);
  assert.equal(iconFor('light_rain_night'), CloudDrizzle);
  assert.equal(iconFor('heavy_rain_day'), CloudRain);
  assert.equal(iconFor('heavy_rain_night'), CloudRain);
});

test('snow is the same icon day or night', () => {
  assert.equal(iconFor('snow_day'), CloudSnow);
  assert.equal(iconFor('snow_night'), CloudSnow);
});

test('thunder by day is lightning', () => {
  assert.equal(iconFor('thunder_day'), CloudLightning);
});

test('as it stands, thunder by night is drizzle and not lightning', () => {
  assert.equal(iconFor('thunder_night'), CloudDrizzle);
});

test('a status the widget does not know is a plain cloud', () => {
  assert.equal(iconFor('fog'), Cloud);
});

test('the icon takes the class it is given', () => {
  const icon = getWeatherIcon(
    { status: 'clear_day' } as WeatherOutput,
    'size-3.5 text-icon'
  );

  assert.equal(icon.props.className, 'size-3.5 text-icon');
});

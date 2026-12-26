/**
 * The `Intl.DateTimeFormat` options that an ICU-style time format asks for.
 *
 * Hour and minute are always shown. Each other part is shown when its letter
 * occurs anywhere in the format.
 */
export function timeFormatOptions(
  timeFormat: string
): Intl.DateTimeFormatOptions {
  const formatOptions: Intl.DateTimeFormatOptions = {
    hour: 'numeric',
    minute: 'numeric',
  };

  // Add date components based on format string
  if (timeFormat.includes('E')) formatOptions.weekday = 'short';
  if (timeFormat.includes('d')) formatOptions.day = 'numeric';
  if (timeFormat.includes('M')) formatOptions.month = 'short';
  if (timeFormat.includes('y')) formatOptions.year = 'numeric';
  if (timeFormat.includes('s')) formatOptions.second = 'numeric';

  // Check for 12-hour format (h = 12-hour, a = AM/PM marker)
  if (timeFormat.includes('h') || timeFormat.includes('a')) {
    formatOptions.hour12 = true;
  }

  return formatOptions;
}

import { useWidgetSetting } from '@overline-zebar/config';
import { DateOutput } from 'zebar';
import { timeFormatOptions } from '../utils/timeFormatOptions';

interface TimeDisplayProps {
  dateOutput: DateOutput | null;
}

export function TimeDisplay({ dateOutput }: TimeDisplayProps) {
  const [timeFormat] = useWidgetSetting('main', 'timeFormat');
  const [timeLocale] = useWidgetSetting('main', 'timeLocale');

  // Ensure we have valid values (useWidgetSetting might return undefined initially)
  const safeTimeFormat = timeFormat || 'EEE d MMM t';
  const safeTimeLocale = timeLocale || 'en-GB';

  // If custom settings are configured, format manually with configured locale
  // Otherwise use provider output
  const isCustomConfigured =
    safeTimeFormat !== 'EEE d MMM t' || safeTimeLocale !== 'en-GB';

  if (isCustomConfigured) {
    // The moment comes from the provider so that each of its reports redraws
    // the clock; a moment read here would not count as a change.
    const moment = dateOutput ? new Date(dateOutput.now) : new Date();
    const formatOptions = timeFormatOptions(safeTimeFormat);

    try {
      return (
        <div className="h-full flex items-center justify-center px-1">
          {new Intl.DateTimeFormat(safeTimeLocale, formatOptions)
            .format(moment)
            .replace(/,/g, '')}
        </div>
      );
    } catch {
      // Fallback if format parsing fails - use safe defaults
      try {
        return (
          <div className="h-full flex items-center justify-center px-1">
            {moment.toLocaleTimeString(safeTimeLocale)}
          </div>
        );
      } catch {
        // Ultimate fallback - no locale
        return (
          <div className="h-full flex items-center justify-center px-1">
            {moment.toLocaleTimeString()}
          </div>
        );
      }
    }
  }

  // Use default provider output
  return (
    <div className="h-full flex items-center justify-center px-1">
      {dateOutput?.formatted ??
        new Intl.DateTimeFormat('en-GB', {
          weekday: 'short',
          day: 'numeric',
          month: 'short',
          hour: 'numeric',
          minute: 'numeric',
        })
          .format(new Date())
          .replace(/,/g, '')}
    </div>
  );
}

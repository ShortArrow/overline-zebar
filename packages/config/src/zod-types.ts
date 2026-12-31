import { z } from 'zod';
import { withOwnIds } from './utils/withOwnIds';

const SystrayIconSchema = z.string();

export const ThemeSchema = z.object({
  id: z.string(),
  name: z.string(),
  colors: z.record(z.string(), z.string()),
});

export const LabelColorSchema = z.union([
  z.literal('--danger'),
  z.literal('--warning'),
  z.literal('--text'),
]);

export const BaseWidgetSettingsSchema = z.object({});

export const ThresholdSchema = z.object({
  id: z.string(),
  min: z.number(),
  max: z.number(),
  labelColor: LabelColorSchema,
});

export const AppSettingsSchema = z.object({
  useAutoTiling: z.boolean(),
  zebarWebsocketUri: z.string(),
  themes: z.array(ThemeSchema),
  currentThemeId: z.string(),
  radius: z.string(),
  windowEffect: z.string().default('acrylic'),
  fontFamily: z.string().default('Geist Mono'),
  systemThemeSync: z.boolean().default(false),
  lightThemeId: z.string().nullable().default('latte'),
  darkThemeId: z.string().nullable().default('default'),
});

export const ProviderSettingsSchema = z.object({
  cpu: z.boolean().default(true),
  memory: z.boolean().default(true),
  weather: z.boolean().default(true),
  battery: z.boolean().default(true),
});

export const MainWidgetSettingsSchema = BaseWidgetSettingsSchema.extend({
  mediaMaxWidth: z.string().default('400'),
  weatherThresholds: z.array(ThresholdSchema).default([]),
  weatherUnit: z
    .union([z.literal('celsius'), z.literal('fahrenheit')])
    .default('celsius'),
  weatherLatitude: z.number().nullable().default(null),
  weatherLongitude: z.number().nullable().default(null),
  pinnedSystrayIcons: z.array(SystrayIconSchema).default([]),
  showSystray: z.boolean().default(true),
  marginX: z.number().default(0),
  paddingLeft: z.number().default(4),
  paddingRight: z.number().default(4),
  dynamicWorkspaceIndicator: z.boolean().default(false),
  timeFormat: z.string().default('EEE d MMM t'),
  timeLocale: z.string().default('en-GB'),
  providers: ProviderSettingsSchema.prefault({}),
  systemStatThresholds: z.array(ThresholdSchema).default([]),
  batteryThresholds: z.array(ThresholdSchema).default([]),
  useInlineStats: z.boolean().default(false),
});

export const LauncherCommandSchema = z.object({
  id: z.string(),
  command: z.string(),
  args: z.array(z.string()),
  title: z.string(),
  icon: z.string().optional(),
});

export const ScriptLauncherWidgetSettingsSchema =
  BaseWidgetSettingsSchema.extend({
    applications: z.array(LauncherCommandSchema).transform(withOwnIds),
  });

export const AllWidgetSettingsSchema = z.object({
  main: MainWidgetSettingsSchema,
  'script-launcher': ScriptLauncherWidgetSettingsSchema,
  'config-widget': z.object({}),
});

export const RootConfigSchema = z.object({
  version: z.number(),
  app: AppSettingsSchema,
  widgets: AllWidgetSettingsSchema.partial(),
});

/**
 * The longest config file text that is parsed. zod records one issue for
 * every entry of a list or record that fails validation, so the cost of a
 * failed parse grows with the input; the text is refused before parsing
 * past this length.
 */
export const MAX_IMPORTED_CONFIG_LENGTH = 262_144;

export type ImportedConfigResult =
  | { success: true; data: z.infer<typeof RootConfigSchema> }
  | { success: false; error: Error };

/**
 * Reads the text of a config file the user chose to import.
 *
 * @returns the config with its defaults filled in, or the error that says
 *   why the text is not a config or that it is longer than
 *   MAX_IMPORTED_CONFIG_LENGTH. It never throws.
 */
export function parseImportedConfig(jsonString: string): ImportedConfigResult {
  if (jsonString.length > MAX_IMPORTED_CONFIG_LENGTH) {
    return {
      success: false,
      error: new Error(
        `The file is too large to be a config (${jsonString.length} characters, the limit is ${MAX_IMPORTED_CONFIG_LENGTH}).`
      ),
    };
  }
  try {
    const validation = RootConfigSchema.safeParse(JSON.parse(jsonString));
    return validation.success
      ? { success: true, data: validation.data }
      : { success: false, error: validation.error };
  } catch (error: unknown) {
    return {
      success: false,
      error: error instanceof Error ? error : new Error(String(error)),
    };
  }
}

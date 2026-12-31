import * as zebar from 'zebar';
import { AllWidgetSettings, RootConfig } from './types';
import { defaultConfig } from './defaults/default-config';
import { deepMerge } from './utils/deepMerge';
import { logger } from './utils/logger';

const STORAGE_KEY = 'overline-zebar-config';

let cachedConfig: RootConfig | null = null;

import { generateId } from './utils/generateId';
import { withOwnIds } from './utils/withOwnIds';

function loadConfig(forceReload = false): RootConfig {
  if (cachedConfig && !forceReload) {
    logger.log('Returning cached config');
    return cachedConfig;
  }

  logger.log(forceReload ? 'Force reloading config' : 'Loading config');

  const stored = localStorage.getItem(STORAGE_KEY);
  if (!stored) {
    logger.log('No config found in storage, using default config');
    cachedConfig = defaultConfig;
    saveConfig(cachedConfig);
    return cachedConfig;
  }

  try {
    const parsed = JSON.parse(stored) as RootConfig;
    logger.log('Successfully parsed config from storage');

    // Ensure all themes have an ID
    parsed.app.themes.forEach((theme) => {
      if (!theme.id) {
        theme.id = generateId();
        logger.log(`Generated new ID for theme: ${theme.name}`);
      }
    });

    // Scripts are told apart by id, here and in the merge below.
    const launcher = parsed.widgets?.['script-launcher'];
    if (Array.isArray(launcher?.applications)) {
      const scripts = withOwnIds(launcher.applications);
      if (scripts.some((script, i) => script !== launcher.applications[i])) {
        launcher.applications = scripts;
        storeScripts(stored, scripts);
      }
    }

    // if (parsed.version < CURRENT_VERSION) parsed = migrate(parsed);

    cachedConfig = deepMerge(defaultConfig, parsed);

    const presetIds = new Set(
      defaultConfig.app.themes.map((theme) => theme.id)
    );
    const userThemes = parsed.app?.themes?.filter(
      (theme) => !presetIds.has(theme.id)
    );
    cachedConfig = {
      ...cachedConfig,
      app: {
        ...cachedConfig.app,
        themes: [...defaultConfig.app.themes, ...(userThemes ?? [])],
      },
    };

    logger.log('Successfully merged default config with user config');

    return cachedConfig;
  } catch (e) {
    logger.error('Failed to parse config, using default config', e);
    cachedConfig = defaultConfig;
    saveConfig(cachedConfig);
    return cachedConfig;
  }
}

/**
 * Puts the scripts into `savedText`, the saved settings as this load read
 * them, and saves that, so that the next load finds the ids this load gave.
 * No other value in the saved settings changes. Other widgets are not told:
 * what they show does not change. If storage refuses the write, the settings
 * in use stay as loaded. A save another widget made at about the same
 * moment, which this window has not seen yet, is overwritten, as when a
 * setting is changed.
 */
function storeScripts(savedText: string, scripts: unknown[]) {
  try {
    const saved = JSON.parse(savedText);
    saved.widgets['script-launcher'].applications = scripts;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(saved));
  } catch (e) {
    logger.error('Failed to save the new script ids', e);
  }
}

function saveConfig(config: RootConfig) {
  cachedConfig = config;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
  logger.log('Successfully saved config to storage');
  zebar.currentWidget().tauriWindow.emit('config-changed');
}

function updateAppSetting<K extends keyof RootConfig['app']>(
  key: K,
  value: RootConfig['app'][K]
): RootConfig {
  const config = loadConfig(true);
  config.app[key] = value;
  saveConfig(config);
  return config;
}

/**
 * True for a name that reaches an object's prototype instead of a property of
 * its own. A widget name or a setting key like that is never written.
 */
function isReservedName(name: string): boolean {
  return name === '__proto__' || name === 'constructor' || name === 'prototype';
}

function updateWidgetSetting(
  widgetName: keyof AllWidgetSettings,
  key: string,
  value: unknown
): RootConfig {
  const config = loadConfig(true);
  if (isReservedName(widgetName) || isReservedName(key)) {
    return config;
  }
  const widgets = config.widgets as Record<string, unknown>;
  if (!widgets[widgetName]) {
    widgets[widgetName] = {};
  }
  const settings = widgets[widgetName] as Record<string, unknown>;
  settings[key] = value;
  saveConfig(config);
  return config;
}

function updateWidgetSettings(
  widgetName: keyof AllWidgetSettings,
  settings: Record<string, unknown>
): RootConfig {
  const config = loadConfig(true);
  if (isReservedName(widgetName)) {
    return config;
  }
  const widgets = config.widgets as Record<string, unknown>;
  if (!widgets[widgetName]) {
    widgets[widgetName] = {};
  }
  widgets[widgetName] = {
    ...(widgets[widgetName] as Record<string, unknown>),
    ...settings,
  };
  saveConfig(config);
  return config;
}

function getAppSetting<K extends keyof RootConfig['app']>(
  key: K
): RootConfig['app'][K] {
  return loadConfig().app[key];
}

function getWidgetSetting(widgetName: string, key: string): unknown {
  const widgets = loadConfig().widgets as Record<string, unknown>;
  return (widgets[widgetName] as Record<string, unknown>)?.[key];
}

export const configService = {
  loadConfig,
  saveConfig,
  updateAppSetting,
  updateWidgetSetting,
  updateWidgetSettings,
  getAppSetting,
  getWidgetSetting,
};

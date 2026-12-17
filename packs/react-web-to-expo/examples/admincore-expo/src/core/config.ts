import type { Locale, Theme } from './model';
import { modules, parseEnabledModules } from './modules/registry';
import type { ModuleId } from './modules/registry';
import { brandName, brandShortName, defaultTheme, logoPath } from './branding/identity';
import { resolveAccent } from './branding/palette';
import type { AccentId } from './branding/palette';
export { modules };
export type { ModuleDefinition } from './modules/registry';
export interface AppConfig {
  publicDemo: boolean;
  name: string;
  shortName: string;
  logoPath: string | null;
  defaultAccent: AccentId;
  allowAccentCustomization: boolean;
  locale: Locale;
  theme: Theme;
  dataMode: string;
  apiBasePath: string;
  enabledModules: readonly ModuleId[];
  unknownModules: readonly string[];
}
export const defaultConfig: AppConfig = {
  publicDemo: false,
  name: 'AdminCore',
  shortName: 'AC',
  logoPath: null,
  defaultAccent: 'indigo',
  allowAccentCustomization: true,
  locale: 'en',
  theme: 'system',
  dataMode: 'demo',
  apiBasePath: '/api',
  enabledModules: parseEnabledModules(undefined).enabled,
  unknownModules: [],
};
export function resolveConfig(env: Record<string, string | undefined>): AppConfig {
  const selection = parseEnabledModules(env.VITE_ENABLED_MODULES);
  const name = brandName(env.VITE_APP_NAME, defaultConfig.name);
  return {
    ...defaultConfig,
    enabledModules: selection.enabled,
    unknownModules: selection.unknown,
    name,
    shortName: brandShortName(env.VITE_APP_SHORT_NAME, name),
    logoPath: logoPath(env.VITE_APP_LOGO),
    defaultAccent: resolveAccent(env.VITE_DEFAULT_ACCENT?.trim()),
    allowAccentCustomization:
      env.VITE_ALLOW_ACCENT_CUSTOMIZATION === undefined ||
      env.VITE_ALLOW_ACCENT_CUSTOMIZATION.trim() === 'true',
    theme: defaultTheme(env.VITE_DEFAULT_THEME?.trim()),
    dataMode: env.VITE_DATA_MODE === undefined ? 'demo' : env.VITE_DATA_MODE.trim(),
    apiBasePath: env.VITE_API_BASE_PATH?.trim() ?? '/api',
    locale: env.VITE_DEFAULT_LOCALE === 'ar' ? 'ar' : 'en',
  };
}
export const isDemo = (config: AppConfig) => config.dataMode === 'demo';

// The public artifact must not inherit a local production deployment configuration.
export function resolveDeploymentConfig(
  env: Record<string, string | undefined>,
  mode: string,
): AppConfig {
  if (mode !== 'public-demo') return resolveConfig(env);
  return {
    ...resolveConfig({
      VITE_DATA_MODE: 'demo',
      VITE_DEFAULT_THEME: 'dark',
      VITE_ENABLED_MODULES: 'dashboard,users,activity,access,settings',
    }),
    publicDemo: true,
  };
}

import type { Theme, StoragePort } from '../model';

export const accentIds = ['indigo', 'blue', 'teal', 'emerald', 'amber', 'rose'] as const;
export type AccentId = (typeof accentIds)[number];
export type ResolvedTheme = Exclude<Theme, 'system'>;
export interface AccentColors {
  primary: string;
  hover: string;
  soft: string;
  text: string;
  secondary: string;
}
export const accentPalettes = {
  indigo: {
    light: {
      primary: '#5145cd',
      hover: '#4438b5',
      soft: '#eeebff',
      text: '#463ab7',
      secondary: '#b4afea',
    },
    dark: {
      primary: '#a79bff',
      hover: '#beb5ff',
      soft: '#211d35',
      text: '#beb5ff',
      secondary: '#6c629d',
    },
  },
  blue: {
    light: {
      primary: '#1d4ed8',
      hover: '#1e40af',
      soft: '#eff6ff',
      text: '#1e40af',
      secondary: '#93c5fd',
    },
    dark: {
      primary: '#60a5fa',
      hover: '#93c5fd',
      soft: '#13243c',
      text: '#93c5fd',
      secondary: '#416b9d',
    },
  },
  teal: {
    light: {
      primary: '#0f766e',
      hover: '#115e59',
      soft: '#f0fdfa',
      text: '#115e59',
      secondary: '#99d7d0',
    },
    dark: {
      primary: '#5eead4',
      hover: '#99f6e4',
      soft: '#102c2a',
      text: '#99f6e4',
      secondary: '#3a8178',
    },
  },
  emerald: {
    light: {
      primary: '#047857',
      hover: '#065f46',
      soft: '#ecfdf5',
      text: '#065f46',
      secondary: '#a7d9bd',
    },
    dark: {
      primary: '#6ee7b7',
      hover: '#a7f3d0',
      soft: '#102b20',
      text: '#a7f3d0',
      secondary: '#43876b',
    },
  },
  amber: {
    light: {
      primary: '#92400e',
      hover: '#78350f',
      soft: '#fffbeb',
      text: '#92400e',
      secondary: '#f2cf82',
    },
    dark: {
      primary: '#fbbf24',
      hover: '#fcd34d',
      soft: '#30250e',
      text: '#fcd34d',
      secondary: '#9a742b',
    },
  },
  rose: {
    light: {
      primary: '#be123c',
      hover: '#9f1239',
      soft: '#fff1f2',
      text: '#9f1239',
      secondary: '#f4a7b6',
    },
    dark: {
      primary: '#fda4af',
      hover: '#fecdd3',
      soft: '#321b24',
      text: '#fecdd3',
      secondary: '#985469',
    },
  },
} as const satisfies Record<AccentId, Record<ResolvedTheme, AccentColors>>;

export function isAccent(value: unknown): value is AccentId {
  return typeof value === 'string' && (accentIds as readonly string[]).includes(value);
}
export function resolveAccent(value: unknown, fallback: AccentId = 'indigo'): AccentId {
  return isAccent(value) ? value : fallback;
}
export function accentTokens(
  accent: AccentId,
  theme: ResolvedTheme,
): Readonly<Record<string, string>> {
  const colors = accentPalettes[accent][theme];
  return {
    '--accent': colors.primary,
    '--accent-hover': colors.hover,
    '--accent-soft': colors.soft,
    '--accent-text': colors.text,
    '--chart-secondary': colors.secondary,
    '--brand-bg': accentPalettes[accent].light.primary,
  };
}
export function accentStorageKey(name: string, mode: string, apiPath: string): string {
  return (
    'general-admin.preferences.accent.v1:' +
    encodeURIComponent(JSON.stringify([name, mode, mode === 'rest' ? apiPath : '']))
  );
}
export function readAccent(
  storage: () => Pick<StoragePort, 'getItem'>,
  key: string,
  fallback: AccentId,
  allowed: boolean,
): AccentId {
  if (!allowed) return fallback;
  try {
    return resolveAccent(storage().getItem(key), fallback);
  } catch {
    return fallback;
  }
}
export function saveAccent(
  storage: () => Pick<StoragePort, 'setItem' | 'removeItem'>,
  key: string,
  value: AccentId | null,
): boolean {
  try {
    if (value === null) storage().removeItem(key);
    else if (isAccent(value)) storage().setItem(key, value);
    else return false;
    return true;
  } catch {
    return false;
  }
}

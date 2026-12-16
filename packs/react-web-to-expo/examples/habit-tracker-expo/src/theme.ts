/** Tailwind 3 tokens the web original uses (gray, indigo, emerald, amber), at their css values. */
export const c = {
  gray50: '#f9fafb', gray100: '#f3f4f6', gray200: '#e5e7eb', gray300: '#d1d5db', gray400: '#9ca3af',
  gray500: '#6b7280', gray600: '#4b5563', gray700: '#374151', gray800: '#1f2937', gray900: '#111827',
  indigo50: '#eef2ff', indigo600: '#4f46e5', indigo700: '#4338ca',
  emerald500: '#10b981', amber50: '#fffbeb', amber200: '#fde68a', amber800: '#92400e',
  white: '#ffffff', header: '#fefefe',
};

/** Tailwind text sizes as [font size, line height]. */
export const ts = {
  xs: { fontSize: 12, lineHeight: 16 },
  sm: { fontSize: 14, lineHeight: 20 },
  base: { fontSize: 16, lineHeight: 24 },
  lg: { fontSize: 18, lineHeight: 28 },
  xl: { fontSize: 20, lineHeight: 28 },
  xxl: { fontSize: 24, lineHeight: 32 },
} as const;

export const categoryColors: Record<string, { bg: string; fg: string; hex: string }> = {
  Health: { bg: '#dcfce7', fg: '#15803d', hex: '#10b981' },
  Fitness: { bg: '#dbeafe', fg: '#1d4ed8', hex: '#3b82f6' },
  Productivity: { bg: '#f3e8ff', fg: '#7e22ce', hex: '#a855f7' },
  Learning: { bg: '#fef9c3', fg: '#a16207', hex: '#eab308' },
  Mindfulness: { bg: '#fce7f3', fg: '#be185d', hex: '#ec4899' },
  Social: { bg: '#e0e7ff', fg: '#4338ca', hex: '#6366f1' },
  Other: { bg: '#f3f4f6', fg: '#374151', hex: '#6b7280' },
};

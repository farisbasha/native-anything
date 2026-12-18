import type { Theme } from '../model';

export function brandName(value: string | undefined, fallback = 'AdminCore'): string {
  const trimmed = value?.trim() ?? '';
  if (
    !trimmed ||
    Array.from(trimmed).length > 80 ||
    Array.from(trimmed).some((char) => char.charCodeAt(0) < 32 || char.charCodeAt(0) === 127)
  )
    return fallback;
  return trimmed;
}
export function brandShortName(value: string | undefined, name: string): string {
  const trimmed = value?.trim() ?? '';
  if (/^[\p{L}\p{N}]{1,4}$/u.test(trimmed))
    return Array.from(trimmed.toUpperCase()).slice(0, 4).join('');
  if (name === 'AdminCore') return 'AC';
  const initials = name
    .split(/\s+/u)
    .slice(0, 3)
    .map((part) => Array.from(part).find((char) => /[\p{L}\p{N}]/u.test(char)) ?? '')
    .join('');
  return Array.from(initials.toUpperCase()).slice(0, 4).join('') || 'AC';
}
export function logoPath(value: string | undefined): string | null {
  const path = value?.trim() ?? '';
  // A path relative to public/, never a URL, absolute path, query, fragment or traversal.
  if (
    !path ||
    path.length > 180 ||
    !/^(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9_-]+\.(?:svg|png|webp|jpe?g|ico)$/i.test(path)
  )
    return null;
  return path;
}
export function publicAsset(base: string, path: string): string {
  return `${base.endsWith('/') ? base : base + '/'}${path}`;
}
export function defaultTheme(value: unknown): Theme {
  return value === 'light' || value === 'dark' || value === 'system' ? value : 'system';
}

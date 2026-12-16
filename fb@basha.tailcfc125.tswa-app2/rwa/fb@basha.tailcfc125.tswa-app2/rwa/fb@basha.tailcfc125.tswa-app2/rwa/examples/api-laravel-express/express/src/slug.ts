/** Port of Laravel `Str::slug($title)` (separator `-`, ASCII transliteration limited to Latin diacritics). */
export function slug(title: string): string {
  let s = title.normalize('NFKD').replace(/\p{M}+/gu, '');
  s = s.replace(/[_]+/g, '-');
  s = s.replace(/@/g, '-at-');
  s = s.toLowerCase().replace(/[^-\p{L}\p{N}\s]+/gu, '');
  s = s.replace(/[-\s]+/g, '-');
  return s.replace(/^-+|-+$/g, '');
}

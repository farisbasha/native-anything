/**
 * Route keys for coverage (gate G4): "<METHOD> <path>" with `{param}` placeholders, or a screen name. `:param` and
 * `{param}` are the same key; a trailing slash is dropped; the method is upper case.
 */
export function routeKey(s: string): string {
  const m = /^([A-Za-z]+)\s+(\S+)$/.exec(s.trim());
  if (!m) return s.trim();
  let p = m[2].replace(/:([A-Za-z_][A-Za-z0-9_]*)/g, '{$1}').replace(/<(?:[^:>]+:)?([^>]+)>/g, '{$1}');
  if (p.length > 1) p = p.replace(/\/+$/, '');
  return `${m[1].toUpperCase()} ${p}`;
}

/** Same key with every parameter name blanked, so `{id}` and `{userId}` in the same place match. */
export const routeShape = (key: string): string => routeKey(key).replace(/\{[^}]*\}/g, '{}');

interface DiscoverySurface {
  stacks?: { surface?: { routes?: { method?: string; path?: string }[]; screens?: { name?: string }[] } }[];
}

/** Every route and screen discovery.json lists, as route keys. */
export function surfaceKeys(discovery: unknown): string[] {
  const out: string[] = [];
  for (const s of (discovery as DiscoverySurface)?.stacks ?? []) {
    for (const r of s.surface?.routes ?? [])
      if (r.method && r.path) out.push(routeKey(`${r.method} ${r.path}`));
    for (const sc of s.surface?.screens ?? []) if (sc.name) out.push(sc.name);
  }
  return [...new Set(out)];
}

/** Glob match for corpus ids and paths: `*` within a segment, `**` across segments, `?` one character. */
export function globToRegExp(glob: string): RegExp {
  let re = '';
  for (let i = 0; i < glob.length; i++) {
    const ch = glob[i];
    if (ch === '*') {
      if (glob[i + 1] === '*') {
        i++;
        if (glob[i + 1] === '/') {
          i++;
          re += '(?:.*/)?';
        } else re += '.*';
      } else re += '[^/]*';
    } else if (ch === '?') re += '[^/]';
    else re += ch.replace(/[.+^${}()|[\]\\]/g, '\\$&');
  }
  return new RegExp(`^${re}$`);
}

export const matchesAny = (value: string, globs: string[]): boolean =>
  globs.some((g) => globToRegExp(g).test(value));

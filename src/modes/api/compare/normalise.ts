import '../normalisers/builtin.js';
import { type CapturedValues, capturedValues, maskCaptured } from '../normalisers/captured.js';
import { isOn, NORMALISERS, type NormaliseContext } from '../normalisers/registry.js';
import type { BodyNormalise } from '../types.js';

export { type CapturedValues, capturedValues, maskCaptured, type NormaliseContext };

/** Escaped glob (`*` within a segment, `**` across segments) against paths like `articles[].slug`. */
export function globToRegExp(pattern: string): RegExp {
  const p = pattern.replace(/^\$\.?/, '');
  const re = p
    .replace(/[.+?^${}()|[\]\\]/g, '\\$&')
    .replace(/\\\[\\\]/g, '\\[\\]')
    .replace(/\*\*/g, '\u0000')
    .replace(/\*/g, '[^.\\[\\]]*')
    .replace(/\u0000/g, '.*');
  return new RegExp(`^${re}$`);
}

const masks = (opts: BodyNormalise) => opts.mask.map(globToRegExp);
const ignores = (opts: BodyNormalise) => opts.ignore.map(globToRegExp);

/** Replaces volatile values by stable placeholders and applies ignore/sort rules. Pure; input is not changed. */
export function normaliseJson(value: unknown, ctx: NormaliseContext): unknown {
  const maskRes = masks(ctx.opts);
  const ignoreRes = ignores(ctx.opts);
  const sortRes = ctx.opts.sortArrays.map((s) => ({ re: globToRegExp(s.path), by: s.by }));
  const walk = (v: unknown, key: string, pat: string): unknown => {
    if (maskRes.some((r) => r.test(pat))) return '<masked>';
    if (Array.isArray(v)) {
      let items = v.map((x) => walk(x, key, `${pat}[]`));
      const rule = sortRes.find((s) => s.re.test(pat));
      if (rule) {
        const keyOf = (x: unknown) =>
          rule.by.length && x && typeof x === 'object'
            ? JSON.stringify(rule.by.map((b) => (x as Record<string, unknown>)[b]))
            : JSON.stringify(x);
        items = [...items].sort((a, b) => (keyOf(a) < keyOf(b) ? -1 : keyOf(a) > keyOf(b) ? 1 : 0));
      }
      return items;
    }
    if (v && typeof v === 'object') {
      const out: Record<string, unknown> = {};
      for (const k of Object.keys(v).sort()) {
        const p = pat ? `${pat}.${k}` : k;
        if (ignoreRes.some((r) => r.test(p))) continue;
        out[k] = walk((v as Record<string, unknown>)[k], k, p);
      }
      return out;
    }
    if (typeof v === 'string') {
      for (const n of NORMALISERS.list()) {
        const r = isOn(n, ctx.opts) ? n.string?.(v, key, ctx) : undefined;
        if (r !== undefined) return r;
      }
      return v;
    }
    if (typeof v === 'number') {
      for (const n of NORMALISERS.list()) {
        const r = isOn(n, ctx.opts) ? n.number?.(v, key, ctx) : undefined;
        if (r !== undefined) return r;
      }
    }
    return v;
  };
  return walk(value, '', '');
}

/** Same placeholders for plain text bodies and header values. */
export function normaliseText(s: string, ctx: NormaliseContext): string {
  let out = s;
  for (const n of NORMALISERS.list()) if (isOn(n, ctx.opts) && n.text) out = n.text(out, ctx);
  return out;
}

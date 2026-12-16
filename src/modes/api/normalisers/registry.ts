import { Registry } from '../../../core/registry.js';
import type { BodyNormalise } from '../types.js';
import { type CapturedValues, maskCaptured } from './captured.js';

export interface NormaliseContext {
  opts: BodyNormalise;
  captured: CapturedValues;
}

/**
 * A built-in response normaliser: a rule that replaces a volatile value (a token, a timestamp, an id...) by a stable
 * placeholder, so two runs of the same application compare equal. The rules run in registration order; the first one that
 * answers a value wins, so a more specific rule is registered before a general one.
 *
 * To add one that lives in this repository: write the object, add one `NORMALISERS.register({...})` call to
 * `builtin.ts` (`rwa new normaliser <id> --builtin` scaffolds it). It is switched on by `normalise.body.<id>: true` in the
 * config (`false` by default; the five original rules keep their old defaults). A normaliser in any other language is a
 * command adapter instead (`normalise.commands`, kind `normaliser` of the command-adapter protocol): no registration.
 *
 * A normaliser hides differences, which is its job and its risk: give it a "must still differ" test.
 */
export interface ValueNormaliser {
  /** The option name (`normalise.body.<id>`) that switches it on. */
  id: string;
  describe: string;
  /** Whether it is on when the config does not say. */
  defaultOn?: boolean;
  /** A string value of a JSON body. `key` is the property name ('' in an array). Undefined: not mine, ask the next rule. */
  string?(value: string, key: string, ctx: NormaliseContext): string | undefined;
  /** A number value of a JSON body. */
  number?(value: number, key: string, ctx: NormaliseContext): string | undefined;
  /**
   * A whole response body that is not JSON (a framework's wire format) turned into the JSON it stands for, which is then
   * compared like any JSON body (and counts as `application/json` for the content-type check). `undefined`: not mine.
   * Gets the media type without parameters, lower-case.
   */
  decode?(text: string, mediaType: string, ctx: NormaliseContext): { value: unknown } | undefined;
  /** A plain text body or a header value. Returns the text (unchanged when nothing matched). */
  text?(text: string, ctx: NormaliseContext): string;
}

export const NORMALISERS = new Registry<ValueNormaliser>('normaliser');

/** Whether a registered normaliser is switched on: the five original rules are plain properties, others live in `extra`. */
export function isOn(n: ValueNormaliser, opts: BodyNormalise): boolean {
  const v = (opts as unknown as Record<string, unknown>)[n.id];
  if (typeof v === 'boolean') return v;
  return opts.extra?.[n.id] ?? n.defaultOn ?? false;
}

export { maskCaptured };

/** The JSON a switched-on decoder makes of a non-JSON response body, if one of them knows the format. */
export function decodeBody(
  text: string,
  headers: Record<string, string>,
  ctx: NormaliseContext,
): { value: unknown } | undefined {
  if (!text) return undefined;
  const media = (headers['content-type'] ?? '').split(';')[0].trim().toLowerCase();
  for (const n of NORMALISERS.list()) {
    if (!n.decode || !isOn(n, ctx.opts)) continue;
    const r = n.decode(text, media, ctx);
    if (r) return r;
  }
  return undefined;
}

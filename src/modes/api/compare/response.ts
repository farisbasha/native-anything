import type { Finding, Severity } from '../findings.js';
import { decodeBody } from '../normalisers/registry.js';
import type { ApiConfig, CorpusRequest, Exchange } from '../types.js';
import { diffCookies, weakens } from './cookies.js';
import { BEHAVIOUR_BY_NAME, contentTypeParams, referenceDate, severityOf } from './headers.js';
import { diffJson, type JsonDiff, shapeOf, stable } from './json.js';
import { type CapturedValues, normaliseJson, normaliseText } from './normalise.js';

export interface CompareCtx {
  cfg: ApiConfig;
  oldName: string;
  newName: string;
  oldCaptured: CapturedValues;
  newCaptured: CapturedValues;
  /** The corpus request (template path, probe detail). */
  req?: CorpusRequest;
}

const SENSITIVE = /e-?mail|pass(word)?|secret|token|hash|salt|phone|address|ssn|birth|iban|card/i;
const SECRET_FIELD = /pass(word)?|secret|token|hash|salt/i;
const REDACT_HEADER = /^(authorization|cookie|set-cookie|x-api-key|proxy-authorization)$/i;

const clip = (s: string, n = 160) => (s.length > n ? `${s.slice(0, n)}...` : s);
const classOf = (s: number) => (s === 0 ? 'none' : `${Math.floor(s / 100)}xx`);

function redactBody(body: string | undefined): string | undefined {
  if (!body) return body;
  return body
    .replace(/("(?:[^"\\]*(?:pass(?:word)?|secret|token|hash)[^"\\]*)"\s*:\s*)"[^"]*"/gi, '$1"<redacted>"')
    .replace(/((?:^|&)[^=&]*(?:pass(?:word)?|secret|token|hash)[^=&]*=)[^&]*/gi, '$1<redacted>');
}

export function repro(req: CorpusRequest | undefined, ex: Exchange): Finding['repro'] {
  const headers: Record<string, string> = {};
  for (const [k, v] of Object.entries(ex.reqHeaders))
    headers[k] = REDACT_HEADER.test(k) ? `${v.split(' ')[0]} <redacted>` : v;
  return {
    method: ex.method,
    // a request that differs per side shows what this side really got, not the shared template
    path: req?.sides ? ex.path : (req?.path ?? ex.path),
    ...(Object.keys(headers).length ? { headers } : {}),
    ...(ex.reqBody ? { body: redactBody(clip(ex.reqBody, 600)) } : {}),
  };
}

/** `POST /api/users` or `PUT /api/user with user.password omitted`. */
export function describe(req: CorpusRequest | undefined, ex: Exchange): string {
  const where = `${ex.method} ${(req?.sides ? ex.path : (req?.path ?? ex.path)).split('?')[0]}`;
  if (req?.probe) return `${where} (${req.probe.detail})`;
  return where;
}

function severityOfStatus(o: number, n: number): Severity {
  if (n === 0 || o === 0) return 'high';
  if (n >= 500 && o < 500) return 'high';
  if (classOf(o) !== classOf(n)) return 'high';
  return 'medium';
}

function bodyOf(ex: Exchange, ctx: CompareCtx, captured: CapturedValues): unknown {
  const dec = ex.json === undefined ? decoded(ex, ctx, captured) : undefined;
  if (dec) return normaliseJson(dec.value, { opts: ctx.cfg.normalise.body, captured });
  if (ex.json !== undefined) return normaliseJson(ex.json, { opts: ctx.cfg.normalise.body, captured });
  return normaliseText(ex.bodyText.trim(), { opts: ctx.cfg.normalise.body, captured });
}

/** The JSON a switched-on body decoder (`normalise.body.flight`) makes of a non-JSON body. */
const decoded = (ex: Exchange, ctx: CompareCtx, captured: CapturedValues) =>
  decodeBody(ex.bodyText, ex.headers, { opts: ctx.cfg.normalise.body, captured });

/** A decoded body counts as JSON: a port that answers JSON where the original answered Flight is not a content-type finding. */
const mediaType = (ex: Exchange, ctx: CompareCtx) =>
  ex.json === undefined && decoded(ex, ctx, { list: [] })
    ? 'application/json'
    : (ex.headers['content-type'] ?? '').split(';')[0].trim().toLowerCase();

function snippet(ex: Exchange, c: CapturedValues, ctx: CompareCtx): unknown {
  const b = bodyOf(ex, ctx, c);
  if (typeof b === 'string') return clip(b);
  const text = JSON.stringify(b);
  return text.length > 400 ? { truncated: clip(text, 400) } : b;
}

/** Compares one request's exchange on OLD and on NEW. Returns every difference as a finding. */
export function compareExchanges(o: Exchange, n: Exchange, ctx: CompareCtx): Finding[] {
  const out: Finding[] = [];
  const req = ctx.req;
  const who = describe(req, o);
  const base = (category: string, key = '') => `response:${o.id}:${category}${key ? `:${key}` : ''}`;
  const mk = (f: Omit<Finding, 'id' | 'area' | 'step'> & { key?: string }): Finding => {
    const { key, ...rest } = f;
    const r = repro(req, n);
    const withOld = req?.sides && r ? { ...r, old: repro(req, o) } : r;
    return { id: base(f.category, key), area: 'response', step: o.id, repro: withOld, ...rest };
  };

  // 1. cascades: a variable an earlier step should have captured is missing on one side
  const missing = [...new Set([...o.unresolved, ...n.unresolved])];
  if (missing.length) {
    const side =
      o.unresolved.length && n.unresolved.length
        ? 'either side'
        : o.unresolved.length
          ? ctx.oldName
          : ctx.newName;
    out.push(
      mk({
        category: 'cascade',
        severity: 'low',
        cascade: true,
        summary: `${who} could not be sent faithfully: {{${missing.join('}}, {{')}}} was never captured on ${side}`,
        fixHint: `Fix the earlier request that should produce ${missing.map((m) => `"${m}"`).join(', ')} on ${side}; this request follows from it.`,
        evidence: { old: o.unresolved, new: n.unresolved },
      }),
    );
    return out;
  }

  // 2. no response at all
  if (o.status === 0 || n.status === 0) {
    if (o.status !== n.status)
      out.push(
        mk({
          category: 'no-response',
          severity: 'high',
          summary: `${who}: ${n.status === 0 ? ctx.newName : ctx.oldName} gave no response (${(n.status === 0 ? n.error : o.error) ?? 'connection failed'})`,
          fixHint: `${n.status === 0 ? ctx.newName : ctx.oldName} dropped or timed out the connection; find the crash or hang for this request.`,
          evidence: { old: o.status || o.error, new: n.status || n.error },
        }),
      );
    return out;
  }

  // 3. status
  if (o.status !== n.status) {
    const sev = severityOfStatus(o.status, n.status);
    const nb = snippet(n, ctx.newCaptured, ctx);
    out.push(
      mk({
        category: 'status',
        severity: sev,
        summary: `${who} returns ${n.status} on ${ctx.newName}; ${ctx.oldName} returns ${o.status}`,
        fixHint: `${who} returns ${n.status} on ${ctx.newName}${n.status >= 500 ? ` (response: ${clip(JSON.stringify(nb), 100)})` : ''}; ${ctx.oldName} returns ${o.status}. Make ${ctx.newName} return ${o.status} here${o.status >= 400 ? `, with ${ctx.oldName}'s error body` : ''}.`,
        evidence: {
          old: { status: o.status, body: snippet(o, ctx.oldCaptured, ctx) },
          new: { status: n.status, body: nb },
        },
      }),
    );
  }

  // 4. content type
  if (mediaType(o, ctx) !== mediaType(n, ctx))
    out.push(
      mk({
        category: 'content-type',
        severity: 'medium',
        summary: `${who}: content type is "${mediaType(n, ctx) || 'none'}" on ${ctx.newName}, "${mediaType(o, ctx) || 'none'}" on ${ctx.oldName}`,
        fixHint: `Send Content-Type ${mediaType(o, ctx) || '(none)'} from ${ctx.newName} for this request.`,
        evidence: { old: mediaType(o, ctx), new: mediaType(n, ctx) },
      }),
    );

  // 5. headers: the behaviour headers (compare/headers.ts) plus the config's own, each in its canonical form
  const hctx = (e: Exchange) => ({ date: referenceDate(e.headers, e.receivedAt) });
  for (const h of ctx.cfg.normalise.headers) {
    if (h === 'content-type') continue;
    // Set-Cookie is compared by 5b; a config that lists it by name keeps its text comparison too (stricter only)
    if (h === 'set-cookie' && !ctx.cfg.normalise.rawHeaders.includes(h)) continue;
    const spec = BEHAVIOUR_BY_NAME.get(h);
    const canon = spec && !ctx.cfg.normalise.rawHeaders.includes(h) ? spec.canon : undefined;
    const hv = (e: Exchange, c: CapturedValues) => {
      const raw = e.headers[h];
      if (raw === undefined && canon) return '';
      const text = normaliseText(raw ?? '', { opts: ctx.cfg.normalise.body, captured: c });
      return canon ? canon(text, hctx(e)) : text;
    };
    const ov = hv(o, ctx.oldCaptured);
    const nv = hv(n, ctx.newCaptured);
    if (ov !== nv)
      out.push(
        mk({
          key: h,
          category: 'header',
          severity: severityOf(spec?.family),
          summary: `${who}: header ${h} is "${nv || '(absent)'}" on ${ctx.newName}, "${ov || '(absent)'}" on ${ctx.oldName}`,
          fixHint: `Set header ${h}: ${ov || '(absent)'} on ${ctx.newName} for this request${spec ? ` (${spec.why})` : ''}.`,
          evidence: { old: ov, new: nv },
        }),
      );
  }

  // 5a. content-type parameters (charset, version, profile...), when the media types agree and neither body is decoded
  if (
    mediaType(o, ctx) === mediaType(n, ctx) &&
    !(o.json === undefined && decoded(o, ctx, { list: [] })) &&
    !(n.json === undefined && decoded(n, ctx, { list: [] }))
  ) {
    const ov = contentTypeParams(o.headers['content-type'] ?? '');
    const nv = contentTypeParams(n.headers['content-type'] ?? '');
    if (ov !== nv)
      out.push(
        mk({
          key: 'content-type-params',
          category: 'header',
          severity: 'low',
          summary: `${who}: content type parameters are "${nv || '(none)'}" on ${ctx.newName}, "${ov || '(none)'}" on ${ctx.oldName}`,
          fixHint: `Send Content-Type ${o.headers['content-type'] ?? '(none)'} from ${ctx.newName} for this request (the parameters tell the client how to decode the body).`,
          evidence: { old: ov, new: nv },
        }),
      );
  }

  // 5b. Set-Cookie: names, attribute sets and lifetimes (on by default; values masked)
  if (ctx.cfg.normalise.cookies)
    for (const d of diffCookies(o.setCookies, n.setCookies, hctx(o).date, hctx(n).date)) {
      const fmt = (l: string[]) =>
        l.length ? l.map((a) => `[${a || 'no attributes'}]`).join(' then ') : 'not set';
      const what =
        d.kind === 'missing'
          ? `${ctx.newName} does not set cookie ${d.name}, ${ctx.oldName} sets it ${fmt(d.old)}`
          : d.kind === 'extra'
            ? `${ctx.newName} sets cookie ${d.name} (${fmt(d.new)}), ${ctx.oldName} does not`
            : `cookie ${d.name} attributes differ: ${ctx.newName} ${fmt(d.new)}, ${ctx.oldName} ${fmt(d.old)}`;
      out.push(
        mk({
          key: d.name,
          category: 'cookie',
          severity: weakens(d) || d.kind === 'missing' ? 'high' : 'medium',
          summary: `${who}: ${what}`,
          fixHint: `Send the cookie ${d.name} from ${ctx.newName} with the attributes ${ctx.oldName} uses: ${fmt(d.old)}${d.lost.length ? ` (missing: ${d.lost.join(', ')})` : ''}.`,
          evidence: { old: d.old, new: d.new },
        }),
      );
    }

  // 6. body, only when the status is the same (otherwise the status finding already says it)
  if (o.status === n.status && mediaType(o, ctx) === mediaType(n, ctx)) {
    const ob = bodyOf(o, ctx, ctx.oldCaptured);
    const nb = bodyOf(n, ctx, ctx.newCaptured);
    if (stable(ob) !== stable(nb)) {
      const bodyOpts = ctx.cfg.normalise.body;
      if (typeof ob === 'string' || typeof nb === 'string') {
        if (ob !== nb)
          out.push(
            mk({
              category: o.status >= 400 ? 'error-text' : 'value',
              severity: o.status >= 400 ? 'low' : 'medium',
              summary: `${who}: body text differs ("${clip(String(nb), 60)}" vs "${clip(String(ob), 60)}")`,
              fixHint: `Return the body ${ctx.oldName} returns: ${clip(JSON.stringify(ob), 120)}.`,
              evidence: { old: clip(String(ob)), new: clip(String(nb)) },
            }),
          );
      } else {
        const diffs = diffJson(ob, nb, bodyOpts);
        if (diffs.length) out.push(...bodyFindings(diffs, o, ob, nb, who, ctx, mk));
      }
    }
  }
  return out;
}

type Mk = (f: Omit<Finding, 'id' | 'area' | 'step'> & { key?: string }) => Finding;

function bodyFindings(
  diffs: JsonDiff[],
  o: Exchange,
  ob: unknown,
  nb: unknown,
  who: string,
  ctx: CompareCtx,
  mk: Mk,
): Finding[] {
  const out: Finding[] = [];
  const isError = o.status >= 400;
  const sameShape = stable(shapeOf(ob)) === stable(shapeOf(nb));
  if (isError) {
    out.push(
      mk({
        category: sameShape ? 'error-text' : 'error-shape',
        severity: sameShape ? 'low' : 'medium',
        summary: `${who}: error body ${sameShape ? 'wording' : 'shape'} differs (status ${o.status})`,
        fixHint: `${ctx.newName} returns ${clip(JSON.stringify(nb), 140)}; ${ctx.oldName} returns ${clip(JSON.stringify(ob), 140)}. Match ${ctx.oldName}'s error ${sameShape ? 'messages' : 'envelope'} so clients keep parsing it.`,
        evidence: { old: ob, new: nb },
      }),
    );
    return out;
  }
  const extra = diffs.filter((d) => d.kind === 'extra');
  const removed = diffs.filter((d) => d.kind === 'missing');
  const types = diffs.filter((d) => d.kind === 'type');
  const values = diffs.filter((d) => d.kind === 'changed');
  const list = (ds: JsonDiff[]) =>
    ds
      .slice(0, 6)
      .map((d) => `\`${d.path}\``)
      .join(', ') + (ds.length > 6 ? ` (+${ds.length - 6})` : '');
  if (extra.length) {
    const sensitive = extra.filter((d) => SENSITIVE.test(d.path));
    out.push(
      mk({
        category: 'field-added',
        severity: sensitive.length ? 'high' : 'medium',
        summary: `${who}: ${ctx.newName} adds field(s) ${list(extra)} that ${ctx.oldName} does not return${sensitive.length ? ' (possible data exposure)' : ''}`,
        fixHint: `Remove ${list(extra)} from the ${ctx.newName} response${sensitive.length ? `; it looks like personal or secret data that ${ctx.oldName} did not expose` : ''}.`,
        evidence: {
          old: undefined,
          new: extra
            .slice(0, 6)
            .map((d) => ({ path: d.path, value: SECRET_FIELD.test(d.path) ? '<redacted>' : d.new })),
        },
      }),
    );
  }
  if (removed.length)
    out.push(
      mk({
        category: 'field-removed',
        severity: 'medium',
        summary: `${who}: ${ctx.newName} omits field(s) ${list(removed)} that ${ctx.oldName} returns`,
        fixHint: `Add ${list(removed)} to the ${ctx.newName} response with the same meaning as in ${ctx.oldName}.`,
        evidence: { old: removed.slice(0, 6).map((d) => ({ path: d.path, value: d.old })), new: undefined },
      }),
    );
  if (types.length)
    out.push(
      mk({
        category: 'field-type',
        severity: 'medium',
        summary: `${who}: type of ${list(types)} differs`,
        fixHint: `Return ${list(types)} with the same JSON type as ${ctx.oldName} (${types[0].old === null ? 'null' : typeof types[0].old} vs ${types[0].new === null ? 'null' : typeof types[0].new} in ${types[0].path}).`,
        evidence: {
          old: types.slice(0, 4).map((d) => ({ path: d.path, value: d.old })),
          new: types.slice(0, 4).map((d) => ({ path: d.path, value: d.new })),
        },
      }),
    );
  if (values.length)
    out.push(
      mk({
        category: 'value',
        severity: 'medium',
        summary: `${who}: value of ${list(values)} differs`,
        fixHint: `Make ${list(values)} equal to ${ctx.oldName}'s (e.g. ${values[0].path}: ${clip(JSON.stringify(values[0].old), 50)} vs ${clip(JSON.stringify(values[0].new), 50)}).`,
        evidence: {
          old: values.slice(0, 4).map((d) => ({ path: d.path, value: d.old })),
          new: values.slice(0, 4).map((d) => ({ path: d.path, value: d.new })),
        },
      }),
    );
  return out;
}

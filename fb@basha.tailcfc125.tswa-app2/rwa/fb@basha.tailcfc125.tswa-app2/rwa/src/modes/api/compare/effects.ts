import type { Finding } from '../findings.js';
import type { ApiConfig, CorpusRequest, Exchange, RunResult, SinkEvent } from '../types.js';
import { diffJson } from './json.js';
import { type CapturedValues, capturedValues, normaliseJson, normaliseText } from './normalise.js';
import { describe, repro } from './response.js';

export interface EffectsComparison {
  findings: Finding[];
  /** Totals of captured side effects per side. */
  totals: { old: Record<string, number>; new: Record<string, number> };
}

interface Norm {
  key: string;
  label: string;
  subject?: string;
  text?: string;
  body?: unknown;
}

const ws = (s: string) => s.replace(/\s+/g, ' ').trim();

function normEvent(e: SinkEvent, cfg: ApiConfig, c: CapturedValues): Norm {
  const o = { opts: cfg.normalise.body, captured: c };
  if (e.kind === 'email') {
    const to = [...(e.to ?? [])].map((x) => x.toLowerCase()).sort();
    return {
      key: `email to ${to.join(', ')}`,
      label: `email to ${to.join(', ') || '(nobody)'}`,
      subject: normaliseText(ws(e.subject ?? ''), o),
      text: normaliseText(ws(e.text ?? ''), o),
    };
  }
  if (e.kind !== 'http') {
    // an event of a kind registered by a command sink: compared by kind, label and body
    const label = normaliseText(e.label ?? (e.to ?? []).join(', '), o);
    return {
      key: `${e.kind} ${label}`,
      label: `${e.kind} ${label}`.trim(),
      subject: e.subject === undefined ? undefined : normaliseText(ws(e.subject), o),
      text: e.text === undefined ? undefined : normaliseText(ws(e.text), o),
      body: e.body !== undefined && typeof e.body === 'object' ? normaliseJson(e.body, o) : e.body,
    };
  }
  const path = normaliseText(e.path ?? '', o);
  return {
    key: `http ${e.method} ${path}`,
    label: `${e.method} ${path}`,
    body:
      e.body !== undefined && typeof e.body === 'object'
        ? normaliseJson(e.body, o)
        : normaliseText(String(e.body ?? ''), o),
  };
}

function group(es: SinkEvent[] | undefined, cfg: ApiConfig, c: CapturedValues): Map<string, Norm[]> {
  const m = new Map<string, Norm[]>();
  for (const e of es ?? []) {
    const n = normEvent(e, cfg, c);
    m.set(n.key, [...(m.get(n.key) ?? []), n]);
  }
  return m;
}

const clip = (s: string, n = 120) => (s.length > n ? `${s.slice(0, n)}...` : s);

function stepFindings(
  o: Exchange,
  n: Exchange,
  cfg: ApiConfig,
  oc: CapturedValues,
  nc: CapturedValues,
  req: CorpusRequest | undefined,
): Finding[] {
  const og = group(o.effects, cfg, oc);
  const ng = group(n.effects, cfg, nc);
  if (og.size === 0 && ng.size === 0) return [];
  const out: Finding[] = [];
  const who = describe(req, n);
  const on = cfg.old.name;
  const nn = cfg.new.name;
  const mk = (
    category: string,
    key: string,
    severity: Finding['severity'],
    summary: string,
    fixHint: string,
    evidence: Finding['evidence'],
  ): Finding => ({
    id: `sink:${o.id}:${category}:${key}`,
    area: 'sink',
    step: o.id,
    category,
    severity,
    summary,
    fixHint,
    evidence,
    repro: repro(req, n),
  });
  for (const k of new Set([...og.keys(), ...ng.keys()])) {
    const a = og.get(k) ?? [];
    const b = ng.get(k) ?? [];
    const label = (a[0] ?? b[0]).label;
    if (a.length > b.length)
      out.push(
        mk(
          'effect-missing',
          k,
          'high',
          `${who}: ${on} sends ${a.length - b.length} ${label} that ${nn} does not`,
          `${nn} never sends ${label} for ${who}; add the ${a[0].subject !== undefined ? 'email' : 'outbound call'} (${a[0].subject ? `subject "${clip(a[0].subject, 60)}"` : label}).`,
          { old: a.map((x) => x.subject ?? x.body ?? x.label), new: [] },
        ),
      );
    if (b.length > a.length)
      out.push(
        mk(
          'effect-extra',
          k,
          'high',
          `${who}: ${nn} sends ${b.length - a.length} ${label} that ${on} does not`,
          `${nn} sends ${label} for ${who} but ${on} does not; remove it (unexpected email or webhook).`,
          { old: [], new: b.map((x) => x.subject ?? x.body ?? x.label) },
        ),
      );
    for (let i = 0; i < Math.min(a.length, b.length); i++) {
      if (a[i].subject !== b[i].subject)
        out.push(
          mk(
            'effect-subject',
            `${k}:${i}`,
            'medium',
            `${who}: subject of ${label} is "${clip(b[i].subject ?? '', 60)}" on ${nn}, "${clip(a[i].subject ?? '', 60)}" on ${on}`,
            `Use the subject "${a[i].subject}" for ${label} in ${nn}.`,
            { old: a[i].subject, new: b[i].subject },
          ),
        );
      if (a[i].text !== b[i].text)
        out.push(
          mk(
            'effect-body',
            `${k}:${i}`,
            'low',
            `${who}: body of ${label} differs`,
            `Match the body of ${label}: ${on} sends "${clip(a[i].text ?? '', 100)}", ${nn} sends "${clip(b[i].text ?? '', 100)}".`,
            { old: clip(a[i].text ?? '', 300), new: clip(b[i].text ?? '', 300) },
          ),
        );
      if (a[i].body !== undefined || b[i].body !== undefined) {
        const d = diffJson(a[i].body, b[i].body, cfg.normalise.body, 6);
        if (d.length)
          out.push(
            mk(
              'effect-payload',
              `${k}:${i}`,
              'medium',
              `${who}: payload of ${label} differs at ${d.map((x) => `\`${x.path || '(root)'}\``).join(', ')}`,
              `Send the same payload to ${label} as ${on}: ${d.map((x) => `${x.path || '(root)'} (${x.kind})`).join(', ')}.`,
              {
                old: d.map((x) => ({ path: x.path, value: x.old })),
                new: d.map((x) => ({ path: x.path, value: x.new })),
              },
            ),
          );
      }
    }
  }
  return out;
}

const cap = (r: RunResult) => capturedValues(r.exchanges.map((e) => e.captured));

function runFindings(
  cfg: ApiConfig,
  corpus: Map<string, CorpusRequest>,
  a: RunResult,
  b: RunResult,
): Finding[] {
  const bm = new Map(b.exchanges.map((e) => [e.id, e]));
  const ac = cap(a);
  const bc = cap(b);
  const out: Finding[] = [];
  for (const ea of a.exchanges) {
    const eb = bm.get(ea.id);
    if (eb) out.push(...stepFindings(ea, eb, cfg, ac, bc, corpus.get(ea.id)));
  }
  return out;
}

const count = (r: RunResult) => {
  const t: Record<string, number> = { email: 0, http: 0 };
  for (const e of r.exchanges) for (const x of e.effects ?? []) t[x.kind] = (t[x.kind] ?? 0) + 1;
  return t;
};

/** Diffs the outbound emails and webhooks captured per request on OLD, on NEW and on the extra OLD runs (noise). */
export function compareEffects(
  cfg: ApiConfig,
  corpus: CorpusRequest[],
  oldRun: RunResult,
  newRun: RunResult,
  noiseRuns: RunResult[] = [],
): EffectsComparison {
  const cmap = new Map(corpus.map((r) => [r.id, r]));
  const findings = runFindings(cfg, cmap, oldRun, newRun);
  const noise = new Set<string>();
  for (const nr of noiseRuns) for (const f of runFindings(cfg, cmap, oldRun, nr)) noise.add(f.id);
  for (const f of findings) if (noise.has(f.id)) f.noise = true;
  return { findings, totals: { old: count(oldRun), new: count(newRun) } };
}

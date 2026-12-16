import { xmlEscape } from '../../../core/assess/render.js';
import type { Thresholds } from '../../../core/scoring.js';
import type { Element } from '../comparators/frames.js';
import { type Fixture, reproduceRecorded } from './fixture.js';
import { type Check, judgePair } from './judge.js';
import { type Category, MUTATIONS, type Mutation, type Work } from './mutations.js';
import { changedPixels, clonePng } from './pixels.js';

export const SELFTEST_SCHEMA = 'rewrite-anything/selftest@0';

export interface Trial {
  screen: string;
  detail: string;
  status: string;
  /** Judge checks that fired (empty when the judge passed it). */
  fired: Check[];
  inkMatch: number;
  largestClusterPx: number;
  /** Unmasked pixels the edit changed (0 with a tree-only edit). */
  changedPx: number;
  /** Planted defect: the judge left `pass`. Benign probe: the judge wrongly failed it. */
  outcome: 'caught' | 'missed' | 'ok' | 'false-alarm' | 'no-op';
}

export interface MutationResult {
  id: string;
  title: string;
  category: Category;
  magnitude: string;
  benign: boolean;
  /** Reported, counted in neither rate. */
  sensitivity: boolean;
  note?: string;
  /** Screens this mutation could not be applied to (no suitable element). */
  notApplicable: string[];
  trials: Trial[];
  caught: number;
  missed: number;
  falseAlarms: number;
  /** caught | partial | missed | not-applicable (planted); ok | false-alarm | not-applicable (benign). */
  verdict: string;
}

export interface RealDefect {
  name: string;
  screen: string;
  recorded: string;
  now: string;
  inkMatch: number;
  fired: Check[];
  pixelsOnly: boolean;
  caught: boolean;
}

export interface SelftestResult {
  schema: typeof SELFTEST_SCHEMA;
  toolVersion: string;
  fixture: { source: string; screens: string[]; scale: number };
  thresholds: Thresholds;
  /** Recorded pairs re-judged: must equal what the live run recorded. */
  reproduction: { screen: string; recorded: string; now: string; ok: boolean }[];
  /** Unmodified recorded pairs. */
  clean: { screen: string; status: string; inkMatch: number }[];
  mutations: MutationResult[];
  real: RealDefect[];
  summary: {
    planted: {
      mutations: number;
      trials: number;
      caught: number;
      missed: number;
      noOp: number;
      catchRate: number;
    };
    benign: { probes: number; trials: number; falseAlarms: number };
    clean: { pairs: number; falseAlarms: number };
    real: { defects: number; caught: number };
    /** Planted defects caught in every screen they applied to. */
    fullyCaught: number;
    missedIds: string[];
  };
  noiseFloor: {
    status: 'measured' | 'not-measured';
    note: string;
    /** Where it was measured (runner, iOS runtime), when measured. */
    environment?: string;
    worstInkMatch?: number;
    worstClusterPx?: number;
    worstFrameDeltaPt?: number;
    captures?: number;
    screens?: number;
  };
  limits: string[];
}

const LIMITS = [
  'Image-space approximations of source-level mistakes, applied to recorded captures; a real SwiftUI padding error also re-flows text anti-aliasing. Source-level mutants need the simulator.',
  'One app (Streakly), one device (iPhone 16), light mode, first viewport only; 5 screens, so a mutation has at most 5 trials.',
  'The element tree is mutated together with the pixels; mutants never exercise live accessibility-tree capture.',
  'Planted magnitudes are fixed in src/modes/app/selftest/mutations.ts and are never tuned to raise the catch rate.',
];

const cloneEls = (a: Element[]): Element[] => a.map((e) => ({ ...e }));
const treeKey = (a: Element[]) => JSON.stringify(a);

function work(fx: Fixture, native: Fixture['screens'][number]): Work {
  const { scale, statusBarPt, homeIndicatorPt } = fx.ctx;
  const png = clonePng(native.native);
  return {
    png,
    els: cloneEls(native.nativeEls),
    orig: native.originalEls,
    scale,
    wPx: png.width,
    hPx: png.height,
    wPt: png.width / scale,
    hPt: png.height / scale,
    topPx: Math.round(statusBarPt * scale),
    bottomPx: png.height - Math.round(homeIndicatorPt * scale),
    statusBarPt,
    homeIndicatorPt,
  };
}

function runMutation(fx: Fixture, m: Mutation): MutationResult {
  const benign = !!m.benign;
  const trials: Trial[] = [];
  const notApplicable: string[] = [];
  for (const s of fx.screens) {
    const w = work(fx, s);
    const detail = m.apply(w);
    if (detail === null) {
      notApplicable.push(s.name);
      continue;
    }
    const changedPx = changedPixels(s.native, w.png, w.topPx, w.bottomPx);
    const treeChanged = treeKey(w.els) !== treeKey(s.nativeEls);
    const e = judgePair(s.original, w.png, s.originalEls, w.els, fx.ctx);
    const failed = e.status !== 'pass';
    const noop = changedPx === 0 && !treeChanged && !benign;
    trials.push({
      screen: s.name,
      detail,
      status: e.status,
      fired: e.fired,
      inkMatch: e.inkMatch,
      largestClusterPx: e.largestClusterPx,
      changedPx,
      outcome: noop ? 'no-op' : benign ? (failed ? 'false-alarm' : 'ok') : failed ? 'caught' : 'missed',
    });
  }
  const real = trials.filter((t) => t.outcome !== 'no-op');
  const caught = real.filter((t) => t.outcome === 'caught').length;
  const missed = real.filter((t) => t.outcome === 'missed').length;
  const falseAlarms = real.filter((t) => t.outcome === 'false-alarm').length;
  let verdict: string;
  if (real.length === 0) verdict = 'not-applicable';
  else if (benign) verdict = falseAlarms === 0 ? 'ok' : 'false-alarm';
  else verdict = missed === 0 ? 'caught' : caught === 0 ? 'missed' : 'partial';
  return {
    id: m.id,
    title: m.title,
    category: m.category,
    magnitude: m.magnitude,
    benign,
    sensitivity: !!m.sensitivity,
    ...(m.note ? { note: m.note } : {}),
    notApplicable,
    trials,
    caught,
    missed,
    falseAlarms,
    verdict,
  };
}

export function runSelftest(
  fx: Fixture,
  toolVersion: string,
  noise?: SelftestResult['noiseFloor'],
): SelftestResult {
  const mutations = MUTATIONS.map((m) => runMutation(fx, m));
  const planted = mutations.filter((m) => !m.benign);
  const benign = mutations.filter((m) => m.benign && !m.sensitivity);
  const clean = fx.screens.map((s) => {
    const e = judgePair(s.original, s.native, s.originalEls, s.nativeEls, fx.ctx);
    return { screen: s.name, status: e.status, inkMatch: e.inkMatch };
  });
  const byScreen = new Map(fx.screens.map((s) => [s.name, s]));
  const real = fx.defects.map((d): RealDefect => {
    const s = byScreen.get(d.screen);
    if (!s) throw new Error(`defect ${d.name}: no recorded screen "${d.screen}"`);
    const e = judgePair(s.original, d.native, s.originalEls, d.nativeEls, fx.ctx);
    return {
      name: d.name,
      screen: d.screen,
      recorded: d.recordedStatus,
      now: e.status,
      inkMatch: e.inkMatch,
      fired: e.fired,
      pixelsOnly: d.nativeEls === null,
      caught: e.status !== 'pass',
    };
  });
  const trials = planted.flatMap((m) => m.trials).filter((t) => t.outcome !== 'no-op');
  const caught = trials.filter((t) => t.outcome === 'caught').length;
  const benignTrials = benign.flatMap((m) => m.trials);
  return {
    schema: SELFTEST_SCHEMA,
    toolVersion,
    fixture: { source: fx.meta.source, screens: fx.screens.map((s) => s.name), scale: fx.meta.scale },
    thresholds: fx.ctx.thresholds,
    reproduction: reproduceRecorded(fx).map(({ screen, recorded, now, ok }) => ({
      screen,
      recorded,
      now,
      ok,
    })),
    clean,
    mutations,
    real,
    summary: {
      planted: {
        mutations: planted.filter((m) => m.verdict !== 'not-applicable').length,
        trials: trials.length,
        caught,
        missed: trials.length - caught,
        noOp: planted.flatMap((m) => m.trials).filter((t) => t.outcome === 'no-op').length,
        catchRate: trials.length ? Math.round((caught / trials.length) * 1000) / 10 : 0,
      },
      benign: {
        probes: benign.length,
        trials: benignTrials.length,
        falseAlarms: benignTrials.filter((t) => t.outcome === 'false-alarm').length,
      },
      clean: { pairs: clean.length, falseAlarms: clean.filter((c) => c.status !== 'pass').length },
      real: { defects: real.length, caught: real.filter((r) => r.caught).length },
      fullyCaught: planted.filter((m) => m.verdict === 'caught').length,
      missedIds: planted.filter((m) => m.verdict === 'missed' || m.verdict === 'partial').map((m) => m.id),
    },
    noiseFloor: noise ?? {
      status: 'not-measured',
      note: 'Live simulator noise-floor run pending: the original has not been captured repeatedly (rwa parity --noise-floor).',
    },
    limits: LIMITS,
  };
}

// ---------- Markdown ----------

export function renderMarkdown(r: SelftestResult): string {
  const s = r.summary;
  const out: string[] = [
    '# Judge self-test (app mode)',
    '',
    `Fixture: ${r.fixture.source}`,
    '',
    `**Catch rate: ${s.planted.caught}/${s.planted.trials} planted defects caught (${s.planted.catchRate}%)** across ${s.planted.mutations} defect types; ` +
      `${s.fullyCaught} types caught in every screen. ` +
      `**False alarms: ${s.benign.falseAlarms}/${s.benign.trials} benign probes + ${s.clean.falseAlarms}/${s.clean.pairs} clean pairs.** ` +
      `Real earlier defects caught: ${s.real.caught}/${s.real.defects}.`,
    '',
    `Noise floor: ${r.noiseFloor.status}. ${r.noiseFloor.note}`,
    '',
    `Thresholds: ink >= ${r.thresholds.inkMatch}%, no solid diff cluster > ${r.thresholds.maxClusterPx} px², element frames within ${r.thresholds.framePt} pt.`,
    '',
    '## Planted defects',
    '',
    '| Defect | Planted | Caught | Result | Fired by | Misses |',
    '|---|---|---:|---|---|---|',
  ];
  for (const m of r.mutations.filter((x) => !x.benign)) {
    const t = m.trials.filter((x) => x.outcome !== 'no-op');
    const fired = [...new Set(t.flatMap((x) => x.fired))].join(', ') || '-';
    const misses =
      t
        .filter((x) => x.outcome === 'missed')
        .map((x) => x.screen)
        .join(', ') || '-';
    out.push(
      `| \`${m.id}\` ${m.title} | ${m.magnitude} | ${m.caught}/${t.length} | ${m.verdict.toUpperCase()} | ${fired} | ${misses} |`,
    );
  }
  out.push(
    '',
    '## False-alarm probes (the judge should pass these)',
    '',
    '| Probe | Trials | False alarms | Result |',
    '|---|---:|---:|---|',
  );
  for (const m of r.mutations.filter((x) => x.benign && !x.sensitivity)) {
    out.push(
      `| \`${m.id}\` ${m.title} | ${m.trials.length} | ${m.falseAlarms} | ${m.verdict.toUpperCase()} |`,
    );
  }
  for (const m of r.mutations.filter((x) => x.sensitivity)) {
    out.push(
      '',
      `Sensitivity probe, counted in neither rate: \`${m.id}\` ${m.title}. The judge failed ${m.falseAlarms}/${m.trials.length} (ink ${m.trials.map((t) => `${t.screen} ${t.inkMatch}%`).join(', ')}). ${m.note ?? ''}`,
    );
  }
  out.push(
    '',
    `Unmodified recorded pairs: ${r.clean.map((c) => `${c.screen} ${c.status.toUpperCase()} (${c.inkMatch}%)`).join(', ')}.`,
    '',
    '## Real defects (earlier runs of the Streakly port)',
    '',
    '| Run | Recorded verdict | Verdict now | Ink | Fired by |',
    '|---|---|---|---:|---|',
  );
  for (const d of r.real)
    out.push(
      `| ${d.name}${d.pixelsOnly ? ' (pixels only)' : ''} | ${d.recorded} | ${d.now} | ${d.inkMatch}% | ${d.fired.join(', ') || '-'} |`,
    );
  out.push(
    '',
    'These were defects in the live port that were later fixed. The judge produced their recorded verdicts in the first place, so this is a regression check, not independent evidence.',
    '',
    '## Misses and what they mean',
    '',
  );
  const notes = r.mutations.filter(
    (m) => !m.benign && m.verdict !== 'caught' && m.verdict !== 'not-applicable',
  );
  if (notes.length === 0) out.push('None.');
  for (const m of notes) out.push(`- \`${m.id}\` (${m.verdict}): ${m.note ?? 'No note: see the table.'}`);
  out.push('', '## Limits', '', ...r.limits.map((l) => `- ${l}`), '');
  return out.join('\n');
}

// ---------- SVG trust card ----------

const FONT = "ui-monospace, SFMono-Regular, Menlo, Consolas, 'Liberation Mono', monospace";

export function renderSvg(r: SelftestResult): string {
  const s = r.summary;
  const W = 960;
  const PAD = 44;
  const body: string[] = [];
  let y = PAD + 8;
  const text = (t: string, x: number, size: number, fill: string, weight = 400, anchor = 'start') =>
    body.push(
      `<text x="${x}" y="${y}" text-anchor="${anchor}" font-family="${FONT}" font-size="${size}" font-weight="${weight}" fill="${fill}" xml:space="preserve">${xmlEscape(t)}</text>`,
    );
  text('TRUST CARD  |  rewrite-anything judge, app mode', PAD, 15, '#61DAFB', 700);
  y += 44;
  text('We planted bugs. Did the judge notice?', PAD, 30, '#F3F4F6', 700);
  y += 22;
  text(
    r.fixture.source.length > 100 ? `${r.fixture.source.slice(0, 97)}...` : r.fixture.source,
    PAD,
    12,
    '#6B7280',
  );
  y += 28;
  const stats = [
    {
      v: `${s.planted.caught}/${s.planted.trials}`,
      l: `planted defects caught (${s.planted.catchRate}%)`,
      c: '#34D399',
    },
    {
      v: `${s.benign.falseAlarms + s.clean.falseAlarms}/${s.benign.trials + s.clean.pairs}`,
      l: 'false alarms (clean + benign)',
      c: s.benign.falseAlarms + s.clean.falseAlarms === 0 ? '#34D399' : '#F87171',
    },
    { v: `${s.real.caught}/${s.real.defects}`, l: 'real earlier defects flagged', c: '#34D399' },
    {
      v: r.noiseFloor.status === 'measured' ? 'measured' : 'pending',
      l: 'noise floor (live sim run)',
      c: r.noiseFloor.status === 'measured' ? '#34D399' : '#FBBF24',
    },
  ];
  const gap = 16;
  const bw = (W - PAD * 2 - gap * (stats.length - 1)) / stats.length;
  for (const [i, st] of stats.entries()) {
    const x = PAD + i * (bw + gap);
    body.push(`<rect x="${x}" y="${y}" width="${bw}" height="84" rx="12" fill="#111827" stroke="#1F2937"/>`);
    const keep = y;
    y = keep + 42;
    text(st.v, x + 16, 30, st.c, 700);
    y = keep + 68;
    text(st.l.length > 34 ? `${st.l.slice(0, 33)}.` : st.l, x + 16, 11, '#9CA3AF');
    y = keep;
  }
  y += 84 + 30;
  text('DEFECT TYPE', PAD, 12, '#61DAFB', 700);
  text('CAUGHT IN', W - PAD - 250, 12, '#61DAFB', 700);
  y += 12;
  const rows = r.mutations.filter((m) => !m.benign && m.verdict !== 'not-applicable');
  const barX = W - PAD - 250;
  for (const m of rows) {
    y += 17;
    const t = m.trials.filter((x) => x.outcome !== 'no-op');
    const colour = m.verdict === 'caught' ? '#34D399' : m.verdict === 'partial' ? '#FBBF24' : '#F87171';
    body.push(`<rect x="${PAD}" y="${y - 10}" width="8" height="8" rx="2" fill="${colour}"/>`);
    text(m.title.length > 64 ? `${m.title.slice(0, 63)}.` : m.title, PAD + 16, 13, '#E5E7EB');
    const cell = 24;
    const gapC = 4;
    for (const [i, tr] of t.entries()) {
      body.push(
        `<rect x="${barX + i * (cell + gapC)}" y="${y - 12}" width="${cell}" height="12" rx="3" fill="${tr.outcome === 'caught' ? '#34D399' : '#F87171'}"><title>${xmlEscape(`${tr.screen}: ${tr.outcome}`)}</title></rect>`,
      );
    }
    text(`${m.caught}/${t.length}`, W - PAD, 13, '#9CA3AF', 400, 'end');
  }
  y += 28;
  const missed = rows.filter((m) => m.verdict !== 'caught').map((m) => m.id);
  const lines: string[] = [];
  let cur = `Missed or partly missed (${missed.length}):`;
  for (const id of missed.length ? missed : ['none']) {
    if (`${cur} ${id},`.length > 104) {
      lines.push(cur);
      cur = `  ${id},`;
    } else cur += ` ${id},`;
  }
  lines.push(cur.replace(/,$/, ''));
  for (const l of lines) {
    text(l, PAD, 12, '#FBBF24');
    y += 17;
  }
  y += 3;
  text(
    'Image-space mutants on recorded captures of one app (5 screens); live noise-floor run pending.',
    PAD,
    12,
    '#6B7280',
  );
  y += 18;
  text(
    `Planted: layout, colour, content, shape, structure, a11y. Thresholds: ink ${r.thresholds.inkMatch}%, cluster ${r.thresholds.maxClusterPx} px², frames ${r.thresholds.framePt} pt.`,
    PAD,
    12,
    '#6B7280',
  );
  const H = y + PAD - 10;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-labelledby="t d">
<title id="t">rewrite-anything trust card</title>
<desc id="d">${xmlEscape(`${s.planted.caught} of ${s.planted.trials} planted defects caught; ${s.benign.falseAlarms + s.clean.falseAlarms} false alarms; noise floor ${r.noiseFloor.status}`)}</desc>
<rect width="${W}" height="${H}" rx="18" fill="#0B0F14"/>
<rect x="1" y="1" width="${W - 2}" height="${H - 2}" rx="17" fill="none" stroke="#1F2937" stroke-width="2"/>
${body.join('\n')}
</svg>
`;
}

// ---------- generated blocks for README.md and docs/trust.md ----------

const mark = (name: string, edge: 'start' | 'end') => `<!-- trust:${name}:${edge} -->`;

/** One-paragraph summary with the real numbers (README "Trust card" and docs/trust.md). */
export function summaryBlock(r: SelftestResult): string {
  const s = r.summary;
  const falseProbes = r.mutations
    .filter((m) => m.benign && !m.sensitivity && m.falseAlarms > 0)
    .map((m) => m.id);
  const nf =
    r.noiseFloor.status === 'measured'
      ? `**Noise floor: measured** on ${r.noiseFloor.environment ?? 'a live simulator'}: each original state captured ${r.noiseFloor.captures} times (${r.noiseFloor.screens} screens), worst run-to-run ink match ${r.noiseFloor.worstInkMatch}%, largest diff cluster ${r.noiseFloor.worstClusterPx} px², worst frame delta ${r.noiseFloor.worstFrameDeltaPt} pt.`
      : '**Noise floor: pending.** The live simulator run that captures each original state several times has not been done yet (`rwa parity --noise-floor`).';
  return [
    `**${s.planted.caught} of ${s.planted.trials} planted defects caught (${s.planted.catchRate}%)** across ${s.planted.mutations} defect types (${s.fullyCaught} types caught on every screen they apply to).`,
    `False alarms: ${s.benign.falseAlarms} of ${s.benign.trials} benign probes${falseProbes.length ? ` (${falseProbes.map((i) => `\`${i}\``).join(', ')})` : ''} and ${s.clean.falseAlarms} of ${s.clean.pairs} clean pairs.`,
    `Earlier real defects of the Streakly port flagged: ${s.real.caught} of ${s.real.defects}.`,
    nf,
    `Missed or partly missed: ${s.missedIds.map((i) => `\`${i}\``).join(', ')}.`,
  ].join('\n\n');
}

/** Compact catch table, one row per defect type. */
export function tableBlock(r: SelftestResult): string {
  const rows = [
    '| Defect type | Planted | Caught | Result |',
    '|---|---|---:|---|',
    ...r.mutations
      .filter((m) => !m.benign && m.verdict !== 'not-applicable')
      .map((m) => {
        const n = m.trials.filter((t) => t.outcome !== 'no-op').length;
        return `| ${m.title} | ${m.magnitude} | ${m.caught}/${n} | ${m.verdict} |`;
      }),
  ];
  return rows.join('\n');
}

/** Replaces the generated blocks (between `<!-- trust:NAME:start -->` and `:end -->`) in a Markdown file. */
export function applyBlocks(text: string, r: SelftestResult): string {
  const blocks: Record<string, string> = { summary: summaryBlock(r), table: tableBlock(r) };
  let out = text;
  for (const [name, body] of Object.entries(blocks)) {
    const a = out.indexOf(mark(name, 'start'));
    const b = out.indexOf(mark(name, 'end'));
    if (a === -1 || b === -1 || b < a) continue;
    out = `${out.slice(0, a + mark(name, 'start').length)}\n${body}\n${out.slice(b)}`;
  }
  return out;
}

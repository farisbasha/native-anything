import fs from 'node:fs';
import path from 'node:path';

import { PARITY_REPORT_SCHEMA_ID } from '../../core/schema/validate.js';
import type { Flow } from './drivers/web/flow.js';
import type { PixelBudget } from './web-budget.js';
import type { ConsoleReport } from './web-console.js';
import type { WebPixelState } from './web-pixel.js';

/** The two files `rwa web compare` writes per device (see gate scripts), as far as the report reads them. */
interface StructuralFile {
  schema: 'rwa.structural-report.v0';
  tolerances: Record<string, number>;
  noise: { runs: number } | 'not-measured';
  states: Record<
    string,
    {
      verdict: 'pass' | 'fail';
      coverage: number;
      counts: { ref: number; cand: number; matched: number; missing: number; extra: number };
      worst: Record<string, number>;
      findings: { kind: string; message: string; hint?: string }[];
    }
  >;
}
interface PixelFile {
  schema: 'rwa.web-pixel-report.v0';
  device: string;
  budget?: PixelBudget;
  states: Record<string, WebPixelState>;
}

export interface WebReportInput {
  /** Folder with one sub-folder per device: structural.json, pixel.json and pixel-noise-*.json (the original against itself). */
  outDir: string;
  flow: Flow;
  title: string;
  from: { framework: string; version?: string; ref?: string };
  to: { framework: string; version?: string; ref?: string };
  toolVersion: string;
  /** Tool versions of the run: chrome, node, os... */
  tools?: Record<string, string>;
  now?: Date;
  /**
   * Checks this pair promises beyond structure and pixels: `console` (console.json) and `no-js` (no-js.json, the structural compare
   * of the original against the port loaded with JavaScript off). A promised file that is missing is an error, never a pass.
   */
  require?: ('console' | 'no-js')[];
}

const readJson = <T>(f: string): T | undefined =>
  fs.existsSync(f) ? (JSON.parse(fs.readFileSync(f, 'utf8')) as T) : undefined;

const round = (n: number) => Math.round(n * 100) / 100;

/**
 * Folds the structural and the pixel result of a web-to-web pair into one proof report v0 (the ledger contract).
 * One result per state and viewport (`<state>@<device>`); it passes only when BOTH comparators pass it. `comparator` is the
 * combined comparator older readers know, `comparators` lists the two that decided. Throws when a viewport lacks one of
 * the two files: a report that silently drops a comparator is not a report of this pair.
 */
export function buildWebParityReport(i: WebReportInput): Record<string, unknown> {
  const devices = fs
    .readdirSync(i.outDir)
    .filter((d) => fs.statSync(path.join(i.outDir, d)).isDirectory())
    .filter(
      (d) =>
        fs.existsSync(path.join(i.outDir, d, 'pixel.json')) ||
        fs.existsSync(path.join(i.outDir, d, 'structural.json')),
    )
    .sort();
  if (devices.length === 0)
    throw new Error(`${i.outDir}: no <device>/structural.json and <device>/pixel.json found`);
  const wanted = new Set(i.flow.states.map((s) => s.name));

  const results: Record<string, unknown>[] = [];
  const items: { id: string; locator?: string; note?: string }[] = [];
  const noiseItems: { id: string; worstInkMatch: number; worstClusterPx: number }[] = [];
  const budgets: PixelBudget[] = [];
  let structRuns = 0;
  let structNoiseMissing = false;
  let pixelNoiseMissing = false;
  let worstDiffPx = 0;
  const tol: Record<string, number> = {};
  const counts = { pass: 0, fail: 0 };
  let consoleChecked = false;
  const noJsStates = new Set<string>();

  for (const device of devices) {
    const dir = path.join(i.outDir, device);
    const s = readJson<StructuralFile>(path.join(dir, 'structural.json'));
    const p = readJson<PixelFile>(path.join(dir, 'pixel.json'));
    if (!s) throw new Error(`${device}: structural.json is missing`);
    if (!p) throw new Error(`${device}: pixel.json is missing`);
    const con = readJson<ConsoleReport>(path.join(dir, 'console.json'));
    const noJs = readJson<StructuralFile>(path.join(dir, 'no-js.json'));
    if (i.require?.includes('console') && !con) throw new Error(`${device}: console.json is missing`);
    if (i.require?.includes('no-js') && !noJs) throw new Error(`${device}: no-js.json is missing`);
    if (con) consoleChecked = true;
    for (const n of Object.keys(noJs?.states ?? {})) noJsStates.add(n);
    if (p.budget) budgets.push(p.budget);
    Object.assign(tol, s.tolerances);
    if (s.noise === 'not-measured') structNoiseMissing = true;
    else structRuns += s.noise.runs;
    const noiseFiles = fs.readdirSync(dir).filter((f) => /^pixel-noise-.*\.json$/.test(f));
    if (noiseFiles.length === 0) pixelNoiseMissing = true;
    for (const f of noiseFiles) {
      const n = readJson<PixelFile>(path.join(dir, f));
      for (const [name, st] of Object.entries(n?.states ?? {})) {
        worstDiffPx = Math.max(worstDiffPx, st.pixel.diffPx);
        noiseItems.push({
          id: `${name}@${device}`,
          worstInkMatch: st.pixel.inkMatch,
          worstClusterPx: st.pixel.largestClusterPx,
        });
      }
    }
    const names = [...new Set([...Object.keys(s.states), ...Object.keys(p.states)])].sort();
    for (const name of names) {
      const id = `${name}@${device}`;
      const fs_ = s.states[name];
      const ps = p.states[name];
      const reasons: string[] = [];
      if (!fs_) reasons.push('structure: this state was not compared');
      else if (fs_.verdict !== 'pass')
        reasons.push(
          ...(fs_.findings.length
            ? fs_.findings.slice(0, 5).map((f) => `structure, ${f.kind}: ${f.message}`)
            : ['structure: failed']),
        );
      if (!ps) reasons.push('replica: this state was not compared');
      else if (ps.verdict !== 'pass') reasons.push(...ps.reasons.map((r) => `replica: ${r}`));
      const cs = con?.states[name];
      if (con && !cs) reasons.push('console: this state was not checked');
      else if (cs && cs.verdict !== 'pass')
        reasons.push(...cs.reasons.slice(0, 5).map((r) => `console, ${r}`));
      const ns = noJs?.states[name];
      if (ns && ns.verdict !== 'pass')
        reasons.push(
          ...(ns.findings.length
            ? ns.findings.slice(0, 5).map((f) => `without JavaScript, ${f.kind}: ${f.message}`)
            : ['without JavaScript: failed']),
        );
      const ok =
        !!fs_ &&
        !!ps &&
        fs_.verdict === 'pass' &&
        ps.verdict === 'pass' &&
        (!con || cs?.verdict === 'pass') &&
        (!ns || ns.verdict === 'pass');
      counts[ok ? 'pass' : 'fail']++;
      const flowState = i.flow.states.find((x) => x.name === name);
      items.push({
        id,
        locator: flowState?.start ?? i.flow.start ?? '/',
        ...(flowState?.note ? { note: flowState.note } : {}),
      });
      results.push({
        id,
        status: ok ? 'pass' : 'fail',
        iterations: 1,
        metrics: {
          ...(ps
            ? {
                inkMatch: ps.pixel.inkMatch,
                diffPx: ps.pixel.diffPx,
                largestClusterPx: ps.pixel.largestClusterPx,
                surfaceClusterPx: ps.pixel.surfaceClusterPx,
              }
            : {}),
          ...(fs_
            ? {
                structure: {
                  verdict: fs_.verdict,
                  coverage: round(fs_.coverage),
                  matched: fs_.counts.matched,
                  missing: fs_.counts.missing,
                  extra: fs_.counts.extra,
                  worst: fs_.worst,
                },
              }
            : {}),
          ...(cs ? { console: cs.verdict } : {}),
          ...(ns
            ? {
                withoutJavaScript: {
                  verdict: ns.verdict,
                  coverage: round(ns.coverage),
                  matched: ns.counts.matched,
                  missing: ns.counts.missing,
                  extra: ns.counts.extra,
                },
              }
            : {}),
        },
        ...(reasons.length ? { reasons } : {}),
      });
    }
  }
  // States the flow promises but no comparator produced: a hole in the corpus is a failure, never a silent pass.
  const seen = new Set(items.map((x) => x.id.split('@')[0]));
  for (const name of wanted)
    if (!seen.has(name)) {
      for (const device of devices) {
        const id = `${name}@${device}`;
        counts.fail++;
        items.push({ id, locator: i.flow.states.find((x) => x.name === name)?.start ?? i.flow.start ?? '/' });
        results.push({
          id,
          status: 'fail',
          iterations: 1,
          metrics: {},
          reasons: ['the flow lists this state but neither comparator produced a result'],
        });
      }
    }

  const budget = budgets[0];
  const uniformBudget = budgets.every(
    (b) => b.maxDiffPx === budget?.maxDiffPx && b.source === budget?.source,
  );
  const total = results.length;
  const measured = !pixelNoiseMissing && !structNoiseMissing && noiseItems.length > 0;
  const override = budgets.find((b) => b.source === 'override' && b.justification);
  const thresholds: Record<string, number | string | boolean> = {
    pixelBudgetPx: budget?.maxDiffPx ?? 'default-thresholds',
    pixelBudgetSource: budget?.source ?? 'default-thresholds',
    ...(uniformBudget ? {} : { pixelBudgetVaries: true }),
    ...Object.fromEntries(Object.entries(tol).map(([k, v]) => [`structure.${k}`, v])),
  };
  return {
    schema: PARITY_REPORT_SCHEMA_ID,
    generated: (i.now ?? new Date()).toISOString(),
    tool: { name: 'rewrite-anything', version: i.toolVersion },
    title: i.title,
    mode: 'app',
    direction: { from: { ...i.from, platform: 'web' }, to: { ...i.to, platform: 'web' } },
    boundary: {
      unit: 'state (first viewport after the page settled), per viewport',
      covers: [
        `Replica: pixel match of each state's screenshot, ink match, solid diff clusters and flat-surface colour, and at most ${budget?.maxDiffPx ?? 'a few'} differing pixel(s) per state (${budget?.source === 'noise-floor' ? 'the measured noise floor of the original against itself' : budget?.source === 'override' ? 'an explicit, justified budget' : 'the default thresholds'})`,
        'Structure: the element tree of both pages (texts, controls with name and role, reading order, frames, colours), matched by content',
        ...(consoleChecked
          ? [
              'Console: the port reports no uncaught exception and no console error (hydration errors included) that the original does not report in the same state',
            ]
          : []),
        ...(noJsStates.size
          ? [
              `Server HTML: with JavaScript off the port shows the element tree of the original's loaded page in ${noJsStates.size} of ${wanted.size} states (${[...noJsStates].sort().join(', ')})`,
            ]
          : []),
        `${devices.length} viewport(s): ${devices.join(', ')}`,
        'Both sides captured by the same browser at the same viewport against the same data; the clock is frozen, Math.random is seeded and animations are off',
      ],
      excludes: [
        'Behaviour after the first paint (clicks, forms, favourite, follow, editing)',
        'Scrolling below the first viewport, hover and focus states, animations',
        'Dark mode, other locales and other browsers (pixel results depend on the browser build and the fonts of the machine)',
        noJsStates.size
          ? `Server HTML of the other states${wanted.size > noJsStates.size ? ` (${[...wanted].filter((n) => !noJsStates.has(n)).join(', ')})` : ''}, streaming order and caching`
          : 'Server rendering (the client build is captured)',
      ],
    },
    corpus: { kind: 'states', count: items.length, items },
    noiseFloor: measured
      ? {
          status: 'measured',
          method:
            'The original was captured twice in the same browser; the two captures were compared with the replica check and, for the structure, with the noise pairs that set its tolerances.',
          runs: 2,
          captures: 2,
          pairs: Math.max(1, Math.round(noiseItems.length / Math.max(1, devices.length))),
          mode: 'same-browser',
          worstInkMatch: Math.min(...noiseItems.map((n) => n.worstInkMatch)),
          worstClusterPx: Math.max(...noiseItems.map((n) => n.worstClusterPx)),
          items: noiseItems,
          thresholds: {
            pixelBudgetPx: budget?.maxDiffPx ?? 'default-thresholds',
            structureNoiseRuns: structRuns,
          },
          note: `The original differs from itself by at most ${worstDiffPx} px in any state and viewport, which is the pixel budget of the replica check${worstDiffPx === 0 ? ' (strict: any differing pixel in the port is a real signal)' : ''}.`,
        }
      : {
          status: 'not-measured',
          note: 'The original was not captured twice with --noise passed to both comparators: the budget is the default thresholds.',
        },
    comparator: {
      id: 'web-same-browser',
      description:
        'Structure (element tree) and replica (pixel) comparison of a web original and its web port captured by the same browser; a state passes only when every check in `comparators` passes. The script decides, no model is involved.',
      thresholds,
    },
    comparators: [
      {
        id: 'replica-pixel',
        description:
          'Pixel match of each screenshot (ink match, solid diff clusters, flat-surface colour) plus a budget of differing pixels taken from the original against itself.',
        thresholds: {
          pixelBudgetPx: budget?.maxDiffPx ?? 'default-thresholds',
          pixelBudgetSource: budget?.source ?? 'default-thresholds',
        },
      },
      {
        id: 'structure',
        description:
          'Element trees matched by content and reading order; texts, controls (name, role), positions, sizes and colours within tolerances derived from the noise pairs.',
        thresholds: Object.fromEntries(Object.entries(tol).map(([k, v]) => [k, v])),
      },
      ...(consoleChecked
        ? [
            {
              id: 'console',
              description:
                'Uncaught exceptions and console errors of the port that the original does not report in the same state.',
              thresholds: { newMessages: 0 },
            },
          ]
        : []),
      ...(noJsStates.size
        ? [
            {
              id: 'without-javascript',
              description:
                "The structure check again: the original's loaded page against the port's address loaded with JavaScript off, for the states the proof lists as server-rendered.",
              thresholds: Object.fromEntries(Object.entries(tol).map(([k, v]) => [k, v])),
            },
          ]
        : []),
    ],
    results,
    summary: {
      total,
      pass: counts.pass,
      candidate: 0,
      close: 0,
      fail: counts.fail,
      verdict: total > 0 && counts.pass === total ? 'pass' : 'fail',
    },
    waivers: override
      ? [
          {
            id: 'web-pixel-budget',
            scope: 'all',
            rule: `${override.maxDiffPx} differing pixel(s) allowed per state`,
            reason: override.justification as string,
          },
        ]
      : [],
    environment: {
      device: devices.join(', '),
      appearance: 'light',
      tools: { ...(i.tools ?? {}), 'rewrite-anything': i.toolVersion },
    },
  };
}

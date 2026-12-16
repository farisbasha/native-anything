import fs from 'node:fs';
import path from 'node:path';

import { readPng } from '../../../core/util/png.js';
import type { ComparatorResult } from '../comparators/kit.js';
import { type A11yInput, compareA11y } from './compare.js';
import { maestroToTree } from './extract.js';

/** Optional `a11y` block of a parity report (v0-compatible: readers that do not know it ignore it). */
export const A11Y_BLOCK_SCHEMA = 'rewrite-anything/a11y@0';

export interface A11yScreenResult {
  id: string;
  verdict: 'pass' | 'fail';
  metrics: Record<string, number>;
  findings: ComparatorResult['findings'];
  skipped?: ComparatorResult['skipped'];
}

export interface A11yBlock {
  schema: typeof A11Y_BLOCK_SCHEMA;
  comparator: { id: 'a11y'; description: string };
  summary: {
    screens: number;
    pass: number;
    fail: number;
    regressions: number;
    inherited: number;
    verdict: 'pass' | 'fail';
  };
  results: A11yScreenResult[];
  note: string;
}

export function buildA11yBlock(screens: { id: string; input: A11yInput }[]): A11yBlock {
  const results = screens.map((s): A11yScreenResult => {
    const r = compareA11y(s.input);
    return {
      id: s.id,
      verdict: r.verdict,
      metrics: r.metrics,
      findings: r.findings,
      ...(r.skipped ? { skipped: r.skipped } : {}),
    };
  });
  const fail = results.filter((r) => r.verdict === 'fail').length;
  return {
    schema: A11Y_BLOCK_SCHEMA,
    comparator: {
      id: 'a11y',
      description:
        'Accessibility trees of original and port; findings with fix hints; does not change the replica verdict.',
    },
    summary: {
      screens: results.length,
      pass: results.length - fail,
      fail,
      regressions: results.reduce((n, r) => n + r.findings.filter((f) => f.scope === 'regression').length, 0),
      inherited: results.reduce((n, r) => n + r.findings.filter((f) => f.scope === 'inherited').length, 0),
      verdict: fail ? 'fail' : 'pass',
    },
    results,
    note: 'Findings marked inherited exist in the original too and never fail the port. Tree order is the platform node order, not screen-reader focus order.',
  };
}

const readJson = (f: string) => JSON.parse(fs.readFileSync(f, 'utf8'));

export interface IosSource {
  statusBarPt: number;
  homeIndicatorPt: number;
  scale: number;
}

/**
 * Reads recorded iOS captures: a trust fixture (`recorded/<screen>/{original,native}-hierarchy.json` + PNGs) or a run
 * output folder (`ref/<screen>/original-hierarchy.json` + the latest `runs/<screen>/<n>/native-hierarchy.json`).
 */
export function readIosScreens(dir: string, ios: IosSource): { id: string; input: A11yInput }[] {
  const root = path.resolve(dir);
  const out: { id: string; input: A11yInput }[] = [];
  const png = (f: string) => (fs.existsSync(f) ? readPng(f) : undefined);
  const rec = path.join(root, 'recorded');
  if (fs.existsSync(rec)) {
    for (const s of fs.readdirSync(rec).sort()) {
      const d = path.join(rec, s);
      if (!fs.existsSync(path.join(d, 'native-hierarchy.json'))) continue;
      out.push({
        id: s,
        input: {
          ref: maestroToTree(readJson(path.join(d, 'original-hierarchy.json')), ios),
          cand: maestroToTree(readJson(path.join(d, 'native-hierarchy.json')), ios),
          refPng: png(path.join(d, 'original.png')),
          candPng: png(path.join(d, 'native.png')),
        },
      });
    }
    return out;
  }
  const refRoot = path.join(root, 'ref');
  if (!fs.existsSync(refRoot)) throw new Error(`${dir}: neither recorded/ nor ref/ found`);
  for (const s of fs.readdirSync(refRoot).sort()) {
    const refDir = path.join(refRoot, s);
    const runs = path.join(root, 'runs', s);
    if (!fs.existsSync(path.join(refDir, 'original-hierarchy.json')) || !fs.existsSync(runs)) continue;
    const last = fs
      .readdirSync(runs)
      .filter((r) => fs.existsSync(path.join(runs, r, 'native-hierarchy.json')))
      .sort()
      .at(-1);
    if (!last) continue;
    out.push({
      id: s,
      input: {
        ref: maestroToTree(readJson(path.join(refDir, 'original-hierarchy.json')), ios),
        cand: maestroToTree(readJson(path.join(runs, last, 'native-hierarchy.json')), ios),
        refPng: png(path.join(refDir, 'original.png')),
        candPng: png(path.join(runs, last, 'native.png')),
      },
    });
  }
  return out;
}

export function formatA11y(b: A11yBlock): string {
  const lines: string[] = [];
  for (const r of b.results) {
    lines.push(
      `${r.verdict === 'pass' ? 'PASS' : 'FAIL'} ${r.id}: ${r.findings.filter((f) => f.scope === 'regression').length} regression(s), ${r.findings.filter((f) => f.scope === 'inherited').length} inherited`,
    );
    for (const f of r.findings) {
      lines.push(
        `  ${f.severity === 'error' ? 'x' : '!'} [${f.rule}${f.scope === 'inherited' ? ', inherited' : ''}] ${f.message}`,
      );
      if (f.severity === 'error') lines.push(`      fix: ${f.hint}`);
    }
    for (const s of r.skipped ?? []) lines.push(`  - skipped ${s.rule}: ${s.reason}`);
  }
  lines.push(
    '',
    `accessibility: ${b.summary.pass}/${b.summary.screens} screens pass, ${b.summary.regressions} regression(s), ${b.summary.inherited} inherited`,
  );
  return lines.join('\n');
}

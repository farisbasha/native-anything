import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';

import { c, info } from '../../core/util/log.js';
import { PROFILES } from './drivers/web/capture.js';
import { captureFlow, loadFlow } from './drivers/web/flow.js';
import { type CompareResult, compareTrees, DEFAULT_TOLERANCES } from './structural/compare.js';
import { deriveTolerances, measureNoise } from './structural/noise.js';
import { inkRects, sampleStyles } from './structural/sample.js';
import type { ElementTree } from './structural/types.js';

export const WEB_HELP = `rwa web: capture and compare web apps (headless Chrome, phone viewport)

Usage
  rwa web capture <url|built-app-dir> --flow <flow.json> [--out <dir>] [--device galaxy-a22-5g|iphone-16]
                                          one screenshot + element tree per state in the flow
Flow file: { "start": "/", "states": [ { "name": "home" }, { "name": "daily", "actions": [ { "tap": "Start" } ] } ] }
Actions: { "tap": "<text>" } | { "type": { "selector": "<css>", "text": "<s>" } } | { "goto": "/path" } | { "wait": <ms> }

  rwa web compare <original-dir> <port-dir> [--state a,b] [--ignore <text>]... [--noise <dirA>,<dirB>]... [--out <file>] [--json]
                                          structural parity of each state (<name>.tree.json + <name>.png in both folders)
Exit code 0 = every state passes, 1 = at least one state fails.

Every state starts from a fresh page load, so states never depend on each other. The clock is frozen,
Math.random is seeded and animations are off unless --no-deterministic is given.`;

export async function webCommand(argv: string[]): Promise<number> {
  const { values, positionals } = parseArgs({
    args: argv,
    allowPositionals: true,
    options: {
      flow: { type: 'string' },
      out: { type: 'string' },
      device: { type: 'string' },
      'no-deterministic': { type: 'boolean' },
      state: { type: 'string' },
      ignore: { type: 'string', multiple: true },
      noise: { type: 'string', multiple: true },
      json: { type: 'boolean' },
      help: { type: 'boolean', short: 'h' },
    },
  });
  const [sub, target] = positionals;
  if (values.help || !sub) {
    console.log(WEB_HELP);
    return sub || values.help ? 0 : 1;
  }
  if (sub === 'capture') {
    if (!target || !values.flow) {
      console.error('usage: rwa web capture <url|dir> --flow <flow.json> [--out <dir>]\n');
      return 1;
    }
    const device = values.device ?? 'galaxy-a22-5g';
    if (!PROFILES[device]) {
      console.error(`unknown device "${device}". Known: ${Object.keys(PROFILES).join(', ')}`);
      return 1;
    }
    const out = path.resolve(values.out ?? 'web-capture');
    const trees = await captureFlow({
      target,
      flow: loadFlow(values.flow),
      outDir: out,
      device,
      determinism: values['no-deterministic'] ? false : undefined,
    });
    for (const [name, t] of Object.entries(trees))
      info(`${c.green('captured')} ${name}: ${t.items.length} items -> ${path.join(out, name)}.png`);
    return 0;
  }
  if (sub === 'compare') return compareCommand(positionals.slice(1), values);
  console.error(`unknown web command "${sub}"\n`);
  console.log(WEB_HELP);
  return 1;
}

interface CompareFlags {
  state?: string;
  ignore?: string[];
  noise?: string[];
  out?: string;
  json?: boolean;
}

function loadState(dir: string, name: string): ElementTree {
  const file = path.join(dir, `${name}.tree.json`);
  const tree = JSON.parse(fs.readFileSync(file, 'utf8')) as ElementTree;
  const png = path.join(dir, `${name}.png`);
  return fs.existsSync(png) ? sampleStyles(inkRects(tree, png), png) : tree;
}

const stateNames = (dir: string) =>
  fs
    .readdirSync(dir)
    .filter((f) => f.endsWith('.tree.json'))
    .map((f) => f.slice(0, -'.tree.json'.length))
    .sort();

async function compareCommand([refDir, candDir]: string[], flags: CompareFlags): Promise<number> {
  if (!refDir || !candDir) {
    console.error(
      'usage: rwa web compare <original-dir> <port-dir> [--state a,b] [--ignore <text>] [--out <file>]\n',
    );
    return 1;
  }
  const wanted = flags.state?.split(',');
  const names = stateNames(refDir).filter(
    (n) => (wanted ? wanted.includes(n) : true) && fs.existsSync(path.join(candDir, `${n}.tree.json`)),
  );
  if (names.length === 0) {
    console.error('no state has a <name>.tree.json in both folders');
    return 1;
  }
  const noise = [];
  for (const spec of flags.noise ?? []) {
    const [a, b] = spec.split(',');
    if (!a || !b) {
      console.error('--noise takes two folders joined by a comma: --noise <dirA>,<dirB>');
      return 1;
    }
    for (const n of stateNames(a).filter((x) => fs.existsSync(path.join(b, `${x}.tree.json`))))
      noise.push(measureNoise(loadState(a, n), loadState(b, n), { ignoreText: flags.ignore }));
  }
  const tolerances = noise.length ? deriveTolerances(noise) : DEFAULT_TOLERANCES;
  const results: Record<string, CompareResult> = {};
  for (const n of names)
    results[n] = compareTrees(loadState(refDir, n), loadState(candDir, n), {
      ignoreText: flags.ignore,
      tolerances,
    });
  const failed = Object.values(results).filter((r) => r.verdict === 'fail').length;
  const report = {
    schema: 'rwa.structural-report.v0',
    tolerances,
    noise: noise.length ? { runs: noise.length } : 'not-measured',
    states: Object.fromEntries(
      Object.entries(results).map(([k, r]) => [
        k,
        { verdict: r.verdict, coverage: r.coverage, counts: r.counts, worst: r.worst, findings: r.findings },
      ]),
    ),
  };
  if (flags.out) fs.writeFileSync(flags.out, `${JSON.stringify(report, null, 2)}\n`);
  if (flags.json) {
    console.log(JSON.stringify(report, null, 2));
  } else {
    for (const [k, r] of Object.entries(results)) {
      info(
        `${r.verdict === 'pass' ? c.green('PASS') : c.red('FAIL')} ${k}  coverage ${Math.round(r.coverage * 100)}%  matched ${r.counts.matched}/${r.counts.ref}  worst: position ${r.worst.position.toFixed(1)} dp, text size ${(r.worst.textSize * 100).toFixed(0)}%, colour dE ${r.worst.color.toFixed(0)}`,
      );
      for (const f of r.findings) info(`     ${f.kind}: ${f.message}\n       fix: ${f.hint}`);
    }
    info(
      failed === 0
        ? c.green(`all ${names.length} states pass`)
        : c.red(`${failed} of ${names.length} states fail`),
    );
  }
  return failed === 0 ? 0 : 1;
}

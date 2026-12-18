import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { VERSION } from '../../cli-help.js';
import { c, info } from '../../core/util/log.js';
import { PROFILES } from './drivers/web/capture.js';
import { captureFlow, loadFlow } from './drivers/web/flow.js';
import { MISSING_HINT, missingMessage, stateSet } from './state-set.js';
import {
  type CompareResult,
  compareTrees,
  DEFAULT_TOLERANCES,
  toleranceFloor,
} from './structural/compare.js';
import { deriveTolerances, measureNoise } from './structural/noise.js';
import { inkRects, sampleStyles, type TextBoxMode, textBoxMode } from './structural/sample.js';
import type { ElementTree } from './structural/types.js';
import {
  loadBudgetOverride,
  measurePixelNoise,
  measurePixelNoiseLocal,
  type PixelBudget,
  resolvePixelBudget,
} from './web-budget.js';
import { consoleReport } from './web-console.js';
import { comparePixelState, type WebPixelState } from './web-pixel.js';
import { buildWebParityReport, type WebReportInput } from './web-report.js';

export const WEB_HELP = `rwa web: capture and compare web apps (headless Chrome, phone viewport)

Usage
  rwa web capture <url|built-app-dir> --flow <flow.json> [--out <dir>] [--device galaxy-a22-5g|iphone-16]
                                          one screenshot + element tree per state in the flow
      [--console]                               also <state>.page.json: console errors and uncaught exceptions of the pages it loaded
      [--no-js]                                 also no-js/<state>.png + .tree.json: the same address with JavaScript off, i.e.
                                                what a server-rendered page shows before any script runs
Flow file: { "start": "/", "states": [ { "name": "home" }, { "name": "daily", "actions": [ { "tap": "Start" } ] } ] }
      "now": "<ISO date>" (optional) sets the frozen clock; needed when a sign-in sets a cookie that expires after hours
      "clock": "running" (optional) starts the clock at "now" and lets it run, for script animations (jQuery fadeIn, animate)
Actions: { "tap": "<text>" } | { "click": "<css>" } | { "type": { "selector": "<css>", "text": "<s>" } } | { "goto": "/path" } | { "wait": <ms> }
  | { "keys": { "selector": "<css>", "text": "<s>" } } (real keystrokes) | { "press": "Enter", "selector": "<css>" } | { "select": { "selector": "<css>", "value": "<v>" } }
  | { "scroll": <dp from the top> } | { "blur": true }
A state that cannot be reached is reported and the others are still captured (exit code 1); a comparison then fails it.

  rwa web compare <original-dir> <port-dir> --pixel [--noise <dirA>,<dirB>]... [--device <profile>] [--flow <flow.json>] [--state a,b] [--out <file>] [--diff-dir <dir>]
                                          replica check for web-to-web pairs captured by the same browser: pixel match of
                                          <name>.png (ink match, largest diff cluster, flat-surface colour). The number of
                                          differing pixels allowed is the worst difference between two captures of the
                                          ORIGINAL (--noise): a clean original means 0 px. Without --noise the default
                                          thresholds judge and the report says the floor was not measured.
      [--max-diff-px <n> --justification "<why>"]   explicit budget; looser than the measured floor needs the justification
      [--config <file>]                             reads web.pixelBudget and the web-pixel-budget waiver from a config
      [--tolerant]                                  default thresholds only, no budget (the native replica rule)
  rwa web compare <original-dir> <port-dir> [--flow <flow.json>] [--state a,b] [--ignore <text>]... [--noise <dirA>,<dirB>]... [--text-box lines|ink] [--out <file>] [--json]
                                          structural match of each state (<name>.tree.json + <name>.png in both folders).
                                          Text frames: measured line boxes when both trees declare them (web driver, in-app React
                                          Native tree), else the drawn ink read from the screenshots; --text-box forces one.
Exit code 0 = every state passes, 1 = at least one state fails. A state that the original, the port or a --noise folder did not
capture FAILS, it is never skipped. --flow names the states that must be there; without it, every state either side has.

  rwa web report <out-dir> --flow <flow.json> --title <text> --from <framework> --to <framework> [--tool name=version]... [--require console,no-js] [--out proof-report.v0.json]
                                          folds the structural and pixel results of every <out-dir>/<device>/ (written by
                                          the two compares above) into one proof report v0, the format of the proof ledger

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
      pixel: { type: 'boolean' },
      'diff-dir': { type: 'string' },
      'text-box': { type: 'string' },
      'max-diff-px': { type: 'string' },
      justification: { type: 'string' },
      config: { type: 'string' },
      tolerant: { type: 'boolean' },
      title: { type: 'string' },
      from: { type: 'string' },
      to: { type: 'string' },
      tool: { type: 'string', multiple: true },
      console: { type: 'boolean' },
      'no-js': { type: 'boolean' },
      require: { type: 'string' },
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
    const failed: string[] = [];
    const trees = await captureFlow({
      target,
      flow: loadFlow(values.flow),
      outDir: out,
      device,
      determinism: values['no-deterministic'] ? false : undefined,
      console: values.console,
      noJs: values['no-js'],
      onFailed: (state, e) => {
        failed.push(state);
        console.error(`${c.red('NOT captured')} ${state}: ${e.message}`);
      },
    });
    for (const [name, t] of Object.entries(trees))
      info(`${c.green('captured')} ${name}: ${t.items.length} items -> ${path.join(out, name)}.png`);
    if (failed.length)
      console.error(`${failed.length} state(s) not captured: ${failed.join(', ')}. A comparison fails them.`);
    return failed.length ? 1 : 0;
  }
  if (sub === 'compare') return compareCommand(positionals.slice(1), values);
  if (sub === 'console') return consoleCommand(positionals.slice(1), values);
  if (sub === 'report') return reportCommand(target, values);
  console.error(`unknown web command "${sub}"\n`);
  console.log(WEB_HELP);
  return 1;
}

function consoleCommand([refDir, ...portDirs]: string[], v: { flow?: string; out?: string }): number {
  if (!refDir || portDirs.length === 0 || !v.flow) {
    console.error('usage: rwa web console <original-dir> <port-dir>... --flow <flow.json> [--out <file>]');
    return 1;
  }
  const report = consoleReport(
    refDir,
    portDirs,
    loadFlow(v.flow).states.map((s) => s.name),
  );
  if (v.out) fs.writeFileSync(v.out, `${JSON.stringify(report, null, 2)}\n`);
  let failed = 0;
  for (const [k, r] of Object.entries(report.states)) {
    if (r.verdict === 'fail') failed++;
    info(`${r.verdict === 'pass' ? c.green('PASS') : c.red('FAIL')} ${k}  console`);
    for (const x of r.reasons) info(`     ${x}`);
  }
  return failed === 0 ? 0 : 1;
}

function reportCommand(
  outDir: string | undefined,
  v: {
    require?: string;
    flow?: string;
    title?: string;
    from?: string;
    to?: string;
    tool?: string[];
    out?: string;
  },
): number {
  if (!outDir || !v.flow || !v.title || !v.from || !v.to) {
    console.error(
      'usage: rwa web report <out-dir> --flow <flow.json> --title <text> --from <framework> --to <framework> [--tool name=version]... [--out <file>]',
    );
    return 1;
  }
  const tools = Object.fromEntries(
    (v.tool ?? []).map((t) => {
      const i = t.indexOf('=');
      return i > 0 ? [t.slice(0, i), t.slice(i + 1)] : [t, ''];
    }),
  );
  const report = buildWebParityReport({
    outDir: path.resolve(outDir),
    flow: loadFlow(v.flow),
    title: v.title,
    from: { framework: v.from },
    to: { framework: v.to },
    toolVersion: VERSION,
    tools,
    require: v.require?.split(',').filter(Boolean) as WebReportInput['require'],
  });
  const text = `${JSON.stringify(report, null, 2)}\n`;
  if (v.out) fs.writeFileSync(v.out, text);
  else process.stdout.write(text);
  const verdict = (report.summary as { verdict: string }).verdict;
  info(
    `${verdict === 'pass' ? c.green('PASS') : c.red('FAIL')} proof report: ${JSON.stringify(report.summary)}`,
  );
  return 0;
}

interface CompareFlags {
  flow?: string;
  state?: string;
  ignore?: string[];
  noise?: string[];
  out?: string;
  json?: boolean;
  pixel?: boolean;
  device?: string;
  'diff-dir'?: string;
  'max-diff-px'?: string;
  justification?: string;
  config?: string;
  tolerant?: boolean;
  'text-box'?: string;
}

function readTree(dir: string, name: string): ElementTree {
  return JSON.parse(fs.readFileSync(path.join(dir, `${name}.tree.json`), 'utf8')) as ElementTree;
}

/** Applies the screenshot measurements the pair needs: drawn ink for text unless both sides give measured line boxes (`textBoxMode`). */
function measureState(dir: string, name: string, tree: ElementTree, mode: TextBoxMode): ElementTree {
  const png = path.join(dir, `${name}.png`);
  if (!fs.existsSync(png)) return tree;
  return mode === 'lines'
    ? sampleStyles(tree, png, tree.viewport.scale, { keepDeclaredText: true })
    : sampleStyles(inkRects(tree, png), png);
}

/** Both states of one pair, measured the same way. */
function loadPair(
  aDir: string,
  bDir: string,
  name: string,
  override?: TextBoxMode,
): { a: ElementTree; b: ElementTree; mode: TextBoxMode } {
  const ta = readTree(aDir, name);
  const tb = readTree(bDir, name);
  const mode = textBoxMode(ta, tb, override);
  return { a: measureState(aDir, name, ta, mode), b: measureState(bDir, name, tb, mode), mode };
}

/** States the caller says must be judged: `--state a,b` (a choice), else every state of `--flow`. Undefined: whatever either side has. */
function expectedStates(flags: CompareFlags): string[] | undefined {
  const inFlow = flags.flow ? loadFlow(flags.flow).states.map((s) => s.name) : undefined;
  return flags.state?.split(',') ?? inFlow;
}

/** `--noise a,b` pairs; undefined (and a message) when one is malformed. */
function noisePairs(flags: CompareFlags): [string, string][] | undefined {
  const out: [string, string][] = [];
  for (const spec of flags.noise ?? []) {
    const [a, b] = spec.split(',');
    if (!a || !b) {
      console.error('--noise takes two folders joined by a comma: --noise <dirA>,<dirB>');
      return undefined;
    }
    out.push([a, b]);
  }
  return out;
}

async function compareCommand([refDir, candDir]: string[], flags: CompareFlags): Promise<number> {
  if (!refDir || !candDir) {
    console.error(
      'usage: rwa web compare <original-dir> <port-dir> [--flow <flow.json>] [--state a,b] [--ignore <text>] [--out <file>]\n',
    );
    return 1;
  }
  if (flags.pixel) return pixelCommand(refDir, candDir, flags);
  const pairs = noisePairs(flags);
  if (!pairs) return 1;
  const set = stateSet({ refDir, candDir, ext: '.tree.json', expected: expectedStates(flags), noise: pairs });
  if (set.names.length === 0) {
    console.error('no state has a <name>.tree.json in either folder');
    return 1;
  }
  const names = set.names.filter((n) => !set.missing.has(n));
  const override = flags['text-box'] as TextBoxMode | undefined;
  if (override && override !== 'lines' && override !== 'ink') {
    console.error('--text-box takes lines or ink');
    return 1;
  }
  const noise = [];
  for (const [a, b] of pairs)
    for (const n of names) {
      const p = loadPair(a, b, n, override);
      noise.push(measureNoise(p.a, p.b, { ignoreText: flags.ignore, textBox: p.mode }));
    }
  // The floor depends on the pair: two web trees from one browser have no platform difference to allow for (compare.ts).
  const first = names.length ? loadPair(refDir, candDir, names[0], override) : undefined;
  const floor = first ? toleranceFloor(first.a, first.b) : DEFAULT_TOLERANCES;
  const tolerances = noise.length ? deriveTolerances(noise, floor) : floor;
  const results: Record<string, CompareResult> = {};
  const modes: Record<string, TextBoxMode> = {};
  for (const n of names) {
    const p = loadPair(refDir, candDir, n, override);
    modes[n] = p.mode;
    results[n] = compareTrees(p.a, p.b, { ignoreText: flags.ignore, tolerances, textBox: p.mode });
  }
  const failed = set.missing.size + Object.values(results).filter((r) => r.verdict === 'fail').length;
  const report = {
    schema: 'rwa.structural-report.v0',
    tolerances,
    noise: noise.length ? { runs: noise.length } : 'not-measured',
    states: Object.fromEntries([
      ...[...set.missing].map(([k, gone]) => [k, notCaptured(k, gone, set.portNotLoaded.has(k))]),
      ...Object.entries(results).map(([k, r]) => [
        k,
        {
          verdict: r.verdict,
          textBox: modes[k],
          coverage: r.coverage,
          counts: r.counts,
          worst: r.worst,
          findings: r.findings,
          notes: r.notes,
        },
      ]),
    ]),
  };
  if (flags.out) fs.writeFileSync(flags.out, `${JSON.stringify(report, null, 2)}\n`);
  if (flags.json) {
    console.log(JSON.stringify(report, null, 2));
  } else {
    for (const [k, gone] of set.missing)
      info(
        `${c.red('FAIL')} ${k}  not captured\n     not-captured: ${missingMessage(k, gone)}\n       fix: ${MISSING_HINT}`,
      );
    for (const [k, r] of Object.entries(results)) {
      info(
        `${r.verdict === 'pass' ? c.green('PASS') : c.red('FAIL')} ${k}  [text frames: ${modes[k]}]  coverage ${Math.round(r.coverage * 100)}%  matched ${r.counts.matched}/${r.counts.ref}  worst: position ${r.worst.position.toFixed(1)} dp, text size ${(r.worst.textSize * 100).toFixed(0)}%, colour dE ${r.worst.color.toFixed(0)}`,
      );
      for (const nt of r.notes)
        info(`     note: ${nt.message} (${nt.count} pair${nt.count === 1 ? '' : 's'})`);
      for (const f of r.findings) info(`     ${f.kind}: ${f.message}\n       fix: ${f.hint}`);
    }
    info(
      failed === 0
        ? c.green(`all ${set.names.length} states pass`)
        : c.red(`${failed} of ${set.names.length} states fail`),
    );
  }
  return failed === 0 ? 0 : 1;
}

/**
 * The result of a state nobody could judge: a failure with nothing matched. `notCaptured` and the finding kind of its own let a
 * seeded-defect table tell "the check caught the defect" from "the capture broke".
 */
const notCaptured = (name: string, gone: string[], portOnly = false) => ({
  verdict: 'fail' as const,
  notCaptured: true,
  // the port's page did not render while the harness captured both sides and the original loaded (StateSet.portNotLoaded)
  ...(portOnly ? { notLoaded: 'port' as const } : {}),
  coverage: 0,
  counts: { ref: 0, cand: 0, matched: 0, missing: 0, extra: 0 },
  worst: { position: 0, textSize: 0, boxSize: 0, color: 0, typeScale: 0 },
  findings: [
    {
      kind: 'not-captured' as const,
      severity: 'error' as const,
      message: missingMessage(name, gone),
      hint: MISSING_HINT,
    },
  ],
  notes: [],
});

function pixelCommand(refDir: string, candDir: string, flags: CompareFlags): number {
  const pairs = noisePairs(flags);
  if (!pairs) return 2;
  const set = stateSet({ refDir, candDir, ext: '.png', expected: expectedStates(flags), noise: pairs });
  if (set.names.length === 0) {
    console.error('no state has a <name>.png in either folder');
    return 1;
  }
  const names = set.names.filter((n) => !set.missing.has(n));
  const device = flags.device ?? 'galaxy-a22-5g';
  let budget: PixelBudget;
  try {
    const noiseDiffPx: number[] = [];
    const noiseLocalInkMatch: number[] = [];
    for (const [a, b] of pairs) {
      noiseDiffPx.push(...measurePixelNoise(a, b, device));
      noiseLocalInkMatch.push(...measurePixelNoiseLocal(a, b, device));
    }
    const override =
      flags['max-diff-px'] !== undefined
        ? { maxDiffPx: Number(flags['max-diff-px']), justification: flags.justification }
        : flags.config
          ? loadBudgetOverride(flags.config)
          : undefined;
    budget = resolvePixelBudget({ noiseDiffPx, noiseLocalInkMatch, override, tolerant: flags.tolerant });
  } catch (e) {
    console.error(e instanceof Error ? e.message : String(e));
    return 2;
  }
  if (budget.source === 'default-thresholds' && !flags.tolerant)
    info(
      c.yellow(
        'noise floor not measured (no --noise pair): the default thresholds judge, which tolerate a few stray pixels. Capture the original twice and pass --noise <a>,<b> for the strict budget.',
      ),
    );
  const states: Record<string, WebPixelState> = Object.fromEntries([
    ...[...set.missing].map(([n, gone]) => [
      n,
      {
        verdict: 'fail' as const,
        notCaptured: true,
        ...(set.portNotLoaded.has(n) ? { notLoaded: 'port' as const } : {}),
        reasons: [missingMessage(n, gone)],
        pixel: {
          width: 0,
          height: 0,
          rawMatch: 0,
          inkMatch: 0,
          diffPx: -1,
          largestClusterPx: -1,
          surfaceClusterPx: -1,
        },
      },
    ]),
    ...names.map((n) => [
      n,
      comparePixelState(path.join(refDir, `${n}.png`), path.join(candDir, `${n}.png`), {
        device,
        maxDiffPx: budget.maxDiffPx,
        localInkMatch: budget.localInkMatch,
        diffOut: flags['diff-dir'] ? path.join(flags['diff-dir'], `${n}.diff.png`) : undefined,
      }),
    ]),
  ]);
  const failed = Object.values(states).filter((s) => s.verdict === 'fail').length;
  const report = { schema: 'rwa.web-pixel-report.v0', device, budget, states };
  if (flags.out) fs.writeFileSync(flags.out, `${JSON.stringify(report, null, 2)}\n`);
  if (flags.json) {
    console.log(JSON.stringify(report, null, 2));
  } else {
    info(
      budget.maxDiffPx === undefined
        ? 'pixel budget: none (default thresholds only)'
        : `pixel budget: ${budget.maxDiffPx} px per state (${budget.source === 'noise-floor' ? `measured noise floor of the original, ${budget.noisePairs} comparison(s)` : `explicit${budget.justification ? `: ${budget.justification}` : ''}`})`,
    );
    for (const [k, s] of Object.entries(states)) {
      info(
        `${s.verdict === 'pass' ? c.green('PASS') : c.red('FAIL')} ${k}  ink match ${s.pixel.inkMatch}%  diff ${s.pixel.diffPx} px  largest cluster ${s.pixel.largestClusterPx} px2`,
      );
      for (const r of s.reasons) info(`     ${r}`);
    }
    info(
      failed === 0
        ? c.green(`all ${set.names.length} states pass (pixel)`)
        : c.red(`${failed} of ${set.names.length} states fail (pixel)`),
    );
  }
  return failed === 0 ? 0 : 1;
}

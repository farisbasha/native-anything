import fs from 'node:fs';
import path from 'node:path';
import { agentsCommand, initAutoCommand, initCommand } from '../agents/cmd.js';
import { VERSION } from '../cli-help.js';
import type { Values } from '../cli-options.js';
import { renderMarkdown as renderAssessMd, renderCard, renderSvg } from '../core/assess/render.js';
import { badgeCommand, ciCommand } from '../core/ci/cmd.js';
import { CONFIG_FILE, loadConfig, screenByName } from '../core/config.js';
import { describeFound, pickStack } from '../core/detect/pick.js';
import { docsCommand } from '../core/docs/check.js';
import {
  discoverRoutes,
  discoveryToOpenApi,
  discoveryToRequests,
  ROUTE_READERS,
  renderDiscovery,
} from '../core/frameworks/index.js';
import { newCommand, packCommand } from '../core/packs/commands.js';
import { posterCommand } from '../core/poster-command.js';
import { writeBothBoard } from '../core/report/both.js';
import { writeReport } from '../core/report/html.js';
import { type BoardJson, boardToParityReport } from '../core/report/parity-report.js';
import { validateParityReport } from '../core/schema/validate.js';
import { c, info } from '../core/util/log.js';
import { waiversCommand } from '../core/waivers/cmd.js';
import { loadApiConfig } from '../modes/api/config.js';
import { loadCorpus } from '../modes/api/corpus/load.js';
import { counts, SEVERITY_RANK } from '../modes/api/findings.js';
import { type FailOn, runApiParity } from '../modes/api/parity.js';
import { assess } from '../modes/app/assess.js';
import { doctor, formatChecks } from '../modes/app/doctor.js';
import { doctorAndroid } from '../modes/app/doctor-android.js';
import { shutdown } from '../modes/app/drivers/ios/simctl.js';
import { applyNoiseFloor, noiseFloorForReport, readNoiseFloor } from '../modes/app/noise.js';
import { noiseFloorAndroid } from '../modes/app/noise-android.js';
import { noiseFloorCommand } from '../modes/app/noise-cmd.js';
import { findFlutterProject, inventoryFlutter } from '../modes/app/profiles/flutter/inventory/cmd.js';
import { renderMarkdown } from '../modes/app/profiles/rn-expo/inventory/render.js';
import { scanProject, starterConfig } from '../modes/app/profiles/rn-expo/inventory/scan.js';
import {
  buildOriginalApp,
  ensureOriginal,
  openSession,
  parity,
  type RunRecord,
  reference,
  seed,
} from '../modes/app/run.js';
import {
  buildOriginalAndroidApp,
  ensureOriginalAndroid,
  openAndroidSession,
  parityAndroid,
  referenceAndroid,
  restoreAndroid,
  seedAndroid,
} from '../modes/app/run-android.js';
import { selftestCommand } from '../modes/app/selftest/cmd.js';
import { benchCommand } from '../modes/bench/cmd.js';
import { loadUpgradeConfig, type UpgradeInfo } from '../modes/upgrade/config.js';

/** Commands that still have their body here. New commands go in their own file and one line in index.ts. */

async function cmdAssess(values: Values, rest: string[]): Promise<number> {
  const report = assess(path.resolve(rest[0] ?? '.'));
  if (values.svg) {
    fs.writeFileSync(path.resolve(values.svg), renderSvg(report));
    info(`${c.green('wrote')} ${values.svg}`);
  }
  if (values.json) console.log(JSON.stringify(report, null, 2));
  else if (values.md) process.stdout.write(renderAssessMd(report));
  else process.stdout.write(renderCard(report));
  return 0;
}

async function cmdRoutes(values: Values, rest: string[]): Promise<number> {
  const dir = path.resolve(rest[0] ?? '.');
  const d = discoverRoutes(dir, values.framework);
  if (!d) {
    const { stack, found } = pickStack(dir, (s) => !!ROUTE_READERS[s.frameworkId]);
    const here = found.filter((s) => s.dir === '.');
    console.error(
      c.red(
        stack
          ? `${here.length ? `No route reader for ${describeFound(here)}.` : 'No app in this folder itself.'} Found a readable app in ${stack.dir}: rwa routes ${path.join(rest[0] ?? '.', stack.dir)}`
          : `rwa routes reads Next.js and React web routes; detected here: ${describeFound(found)}. For other stacks, see rwa detect (routes.files) or pass --framework <id>.`,
      ),
    );
    return 1;
  }
  if (values.openapi)
    console.log(JSON.stringify(discoveryToOpenApi(d, values.title ?? path.basename(dir)), null, 2));
  else if (values.requests) {
    const r = discoveryToRequests(d);
    console.log(JSON.stringify(r.entry, null, 2));
    if (r.vars.length) console.error(`define these variables under "chain.vars": ${r.vars.join(', ')}`);
    for (const s of r.skipped) console.error(`skipped ${s}`);
  } else if (values.json) console.log(JSON.stringify(d, null, 2));
  else process.stdout.write(renderDiscovery(d));
  return 0;
}

async function cmdDoctor(values: Values, _rest: string[]): Promise<number> {
  let device = values.device;
  let platform = values.platform;
  if (!device || !platform) {
    try {
      const cfg = loadConfig(values.config);
      device = device ?? cfg.device;
      platform = platform ?? cfg.platform;
    } catch {
      /* no config: generic checks */
    }
  }
  const checks = platform === 'android' ? await doctorAndroid(device) : await doctor(device);
  if (values.json) console.log(JSON.stringify(checks, null, 2));
  else console.log(formatChecks(checks));
  return checks.some((k) => k.required && !k.ok) ? 1 : 0;
}

async function cmdInventory(values: Values, rest: string[]): Promise<number> {
  const asked = path.resolve(rest[0] ?? '.');
  const flutterDir = findFlutterProject(asked);
  if (flutterDir) {
    inventoryFlutter(flutterDir, { out: values.out, init: values.init, json: values.json });
    return 0;
  }
  const picked = pickStack(asked, (s) => s.frameworkId === 'react-native-expo');
  if (!picked.dir) {
    console.error(
      c.red(
        `rwa inventory reads React Native / Expo apps; detected here: ${describeFound(picked.found)}. Run rwa detect ${rest[0] ?? '.'} for the right command.`,
      ),
    );
    return 1;
  }
  const dir = picked.dir;
  if (dir !== asked) info(c.dim(`React Native app found in ${picked.stack?.dir}`));
  const inv = scanProject(dir);
  const out = path.resolve(values.out ?? path.join(dir, '.rewrite-anything'));
  fs.mkdirSync(out, { recursive: true });
  fs.writeFileSync(path.join(out, 'inventory.json'), `${JSON.stringify(inv, null, 2)}\n`);
  fs.writeFileSync(path.join(out, 'inventory.md'), renderMarkdown(inv));
  if (values.init) {
    const f = path.join(process.cwd(), 'rewrite-anything.config.json');
    if (fs.existsSync(f)) info(c.yellow(`kept existing ${f}`));
    else {
      fs.writeFileSync(f, `${JSON.stringify(starterConfig(inv, dir, process.cwd()), null, 2)}\n`);
      info(`wrote ${f}`);
    }
  }
  if (values.json) console.log(JSON.stringify(inv, null, 2));
  else console.log(renderMarkdown(inv));
  info(c.dim(`wrote ${path.join(out, 'inventory.json')} and inventory.md`));
  return 0;
}

async function cmdCapture(values: Values, rest: string[]): Promise<number> {
  const cfg = loadConfig(values.config);
  if (cfg.platform === 'android') {
    const s = await openAndroidSession(cfg);
    if (values.build) await buildOriginalAndroidApp(s);
    else await ensureOriginalAndroid(s);
    const list = rest.length ? rest.map((n) => screenByName(cfg, n)) : cfg.screens;
    for (const screen of list) {
      const r = await referenceAndroid(s, screen, {
        refresh: values.refresh,
        hierarchy: !values['no-frames'],
      });
      info(`${c.green('captured')} ${screen.name} ${screen.route} -> ${r.png} (${Math.round(r.ms / 1000)}s)`);
    }
    return 0;
  }
  const s = await openSession(cfg);
  if (values.build) await buildOriginalApp(s);
  else await ensureOriginal(s);
  const screens = rest.length ? rest.map((n) => screenByName(cfg, n)) : cfg.screens;
  for (const screen of screens) {
    const r = await reference(s, screen, { refresh: values.refresh, hierarchy: !values['no-frames'] });
    info(`${c.green('captured')} ${screen.name} ${screen.route} -> ${r.png} (${Math.round(r.ms / 1000)}s)`);
  }
  return 0;
}

async function cmdBench(values: Values, rest: string[]): Promise<number> {
  return benchCommand(rest, values, VERSION);
}

async function cmdUpgrade(values: Values, _rest: string[]): Promise<number> {
  return apiParity(values, true);
}

async function cmdSelftest(values: Values, _rest: string[]): Promise<number> {
  const fixture =
    values.fixture ?? path.resolve(import.meta.dirname, '../../../examples/streakly-swiftui/trust');
  if (!fs.existsSync(path.join(fixture, 'fixture.json')))
    throw new Error(
      `no fixture.json in ${fixture}; pass --fixture <dir> (the repo ships examples/streakly-swiftui/trust)`,
    );
  return selftestCommand({
    fixture,
    toolVersion: VERSION,
    json: values.json,
    md: values.md,
    svg: values.svg,
    out: values.out,
    minCatch: values['min-catch'] === undefined ? undefined : Number(values['min-catch']),
    check: values.compare,
    docs: values.docs,
  });
}

async function cmdWaivers(values: Values, rest: string[]): Promise<number> {
  return waiversCommand(rest, {
    config: values.config,
    report: values.report,
    json: values.json,
    md: values.md,
    strict: values.strict,
  });
}

async function cmdSeed(values: Values, _rest: string[]): Promise<number> {
  const cfg = loadConfig(values.config);
  if (cfg.platform === 'android') {
    await seedAndroid(await openAndroidSession(cfg));
    info('seeded');
    return 0;
  }
  const s = await openSession(cfg);
  await seed(s);
  info('seeded');
  return 0;
}

/** `rwa prove`: compare screens (app), endpoints (`prove api`) or measure the noise floor. */
export async function cmdProveDirect(values: Values, rest: string[]): Promise<number> {
  if (rest[0] === 'api') return apiParity(values);
  const cfg = loadConfig(values.config);
  if (values['noise-floor']) {
    const n = values.captures === undefined ? undefined : Number(values.captures);
    if (n !== undefined && (!Number.isInteger(n) || n < 2))
      throw new Error('--captures must be a whole number >= 2');
    const run = cfg.platform === 'android' ? noiseFloorAndroid : noiseFloorCommand;
    return run(cfg, values.all ? [] : rest, {
      captures: n,
      offline: values.offline,
      json: values.json,
    });
  }
  for (const a of applyNoiseFloor(cfg)) info(c.dim(`noise floor: threshold ${a}`));
  const names = values.all ? cfg.screens.map((x) => x.name) : rest;
  if (names.length === 0) throw new Error('name a screen (or --all)');
  if (cfg.platform === 'android') {
    const as = await openAndroidSession(cfg);
    const af = values.frames ? 'always' : values['no-frames'] ? 'never' : 'auto';
    const recs: RunRecord[] = [];
    let abuilt = false;
    for (const n of names) {
      recs.push(
        await parityAndroid(as, screenByName(cfg, n), {
          build: !values['no-build'] && !abuilt,
          frames: af,
          refresh: values.refresh,
        }),
      );
      abuilt = true;
    }
    if (values.json) console.log(JSON.stringify(recs, null, 2));
    return recs.every((r) => r.status === 'pass') ? 0 : 2;
  }
  const s = await openSession(cfg);
  const frames = values.frames ? 'always' : values['no-frames'] ? 'never' : 'auto';
  const records: RunRecord[] = [];
  let built = false;
  for (const n of names) {
    const r = await parity(s, screenByName(cfg, n), {
      build: !values['no-build'] && !built,
      frames,
      refresh: values.refresh,
    });
    built = true;
    records.push(r);
  }
  if (values.json) console.log(JSON.stringify(records, null, 2));
  return records.every((r) => r.status === 'pass') ? 0 : 2;
}

async function cmdReport(values: Values, rest: string[]): Promise<number> {
  if (rest[0] === 'validate') {
    const file = rest[1];
    if (!file) throw new Error('usage: rwa report validate <proof-report.json>');
    const errs = validateParityReport(JSON.parse(fs.readFileSync(path.resolve(file), 'utf8')));
    if (values.json) console.log(JSON.stringify({ file, valid: errs.length === 0, errors: errs }, null, 2));
    else if (errs.length) console.log(errs.map((e) => `  - ${e}`).join('\n'));
    info(errs.length ? c.red(`INVALID ${file} (${errs.length} problem(s))`) : `${c.green('valid')} ${file}`);
    return errs.length ? 1 : 0;
  }
  if (rest[0] === 'both') {
    const [, iosDir, androidDir] = rest;
    if (!iosDir || !androidDir)
      throw new Error('usage: rwa report both <ios-board-dir> <android-board-dir> [--out <dir>]');
    const r = writeBothBoard(
      values.title ?? 'One Expo app, two native ports',
      {
        dir: path.resolve(iosDir),
        platform: 'iOS',
        nativeName: 'SwiftUI',
        device: 'iPhone 16 simulator',
      },
      {
        dir: path.resolve(androidDir),
        platform: 'Android',
        nativeName: 'Jetpack Compose',
        device: values.device ?? 'Android device',
      },
      path.resolve(values.out ?? 'both-natives'),
    );
    info(`${c.green('board')} ${r.html} (${r.screens} screens)`);
    return 0;
  }
  if (rest[0] === 'convert') {
    const file = rest[1];
    if (!file)
      throw new Error('usage: rwa report convert <board.json> [--out <file>] [--config <file>] [--env k=v]');
    const board = JSON.parse(fs.readFileSync(path.resolve(file), 'utf8')) as BoardJson;
    // --noise <noise-floor.json> (or the config's measured floor) fills noiseFloor in the report.
    const noise = values.noise
      ? JSON.parse(fs.readFileSync(path.resolve(values.noise), 'utf8'))
      : values.config
        ? readNoiseFloor(loadConfig(values.config))
        : null;
    const environment = Object.fromEntries(
      (values.env ?? []).map((kv) => {
        const i = kv.indexOf('=');
        return [kv.slice(0, i), kv.slice(i + 1)];
      }),
    );
    const report = boardToParityReport(board, {
      toolVersion: VERSION,
      config: values.config ? loadConfig(values.config) : undefined,
      environment,
      direction: values.from && values.to ? { from: values.from, to: values.to } : undefined,
      noiseFloor: noise ? noiseFloorForReport(noise) : undefined,
    });
    const errs = validateParityReport(report);
    if (errs.length) throw new Error(`converted report is invalid:\n  - ${errs.join('\n  - ')}`);
    const text = `${JSON.stringify(report, null, 2)}\n`;
    if (values.out) {
      fs.writeFileSync(path.resolve(values.out), text);
      info(`${c.green('wrote')} ${values.out}`);
    } else process.stdout.write(text);
    return 0;
  }
  const cfg = loadConfig(values.config);
  const out = await writeReport(cfg, { gif: !values['no-gif'] });
  info(`${c.green('board')} ${out.html}`);
  if (out.gif) info(`${c.green('gif')}   ${out.gif}`);
  return 0;
}

async function cmdCi(values: Values, rest: string[]): Promise<number> {
  return ciCommand(rest, {
    failOn: values['fail-on'],
    tag: values.tag,
    boardUrl: values['board-url'],
    out: values.out,
    json: values.json,
    base: values.base,
    head: values.head,
    ledger: values.ledger,
  });
}

async function cmdBadge(values: Values, rest: string[]): Promise<number> {
  return badgeCommand(rest, { out: values.out, name: values.name, label: values.label });
}

async function cmdInit(values: Values, rest: string[]): Promise<number> {
  if (values.auto)
    return initAutoCommand({
      dir: values.dir,
      stack: rest[0],
      fromDiscovery: values['from-discovery'],
      to: values.to,
      agent: values.agent,
      cli: values.cli,
      dryRun: values['dry-run'],
      force: values.force,
      json: values.json,
    });
  return initCommand({
    dir: values.dir,
    agent: values.agent,
    pack: values.pack,
    cli: values.cli,
    dryRun: values['dry-run'],
    force: values.force,
    json: values.json,
    guard: values.guard,
    original: values.original,
  });
}

async function cmdAgents(values: Values, rest: string[]): Promise<number> {
  return agentsCommand(rest, { check: values.check });
}

async function cmdPack(values: Values, rest: string[]): Promise<number> {
  return packCommand(rest, {
    all: values.all,
    strict: values.strict,
    json: values.json,
    out: values.out,
    check: values.check,
    ledger: values.ledger,
    base: values.base,
  });
}

async function cmdDocs(values: Values, rest: string[]): Promise<number> {
  return docsCommand(rest, { json: values.json, dir: values.dir, strict: values.strict });
}

async function cmdPoster(values: Values, rest: string[]): Promise<number> {
  return posterCommand(rest, { theme: values.theme, out: values.out, size: values.size });
}

async function cmdNew(values: Values, rest: string[]): Promise<number> {
  return newCommand(rest, {
    mode: values.mode,
    maintainer: values.maintainer,
    dir: values.dir,
    from: values.from,
    builtin: values.builtin,
    lang: values.lang,
  });
}

async function cmdShutdown(values: Values, _rest: string[]): Promise<number> {
  const cfg = loadConfig(values.config);
  if (cfg.platform === 'android') {
    info((await restoreAndroid(cfg)) ? 'restored the device settings' : 'no saved device state');
    return 0;
  }
  const s = await import('../modes/app/drivers/ios/simctl.js').then((m) => m.resolveDevice(cfg.device));
  await shutdown(s.udid);
  info(`shut down ${s.name}`);
  return 0;
}

async function apiParity(
  values: {
    config?: string;
    out?: string;
    json?: boolean;
    'fail-on'?: string;
    'no-probes'?: boolean;
    'noise-runs'?: string;
    plan?: boolean;
  },
  upgradeMode = false,
): Promise<number> {
  const failOn = (values['fail-on'] ?? 'low') as FailOn;
  if (!['high', 'medium', 'low', 'none'].includes(failOn))
    throw new Error('--fail-on must be high, medium, low or none');
  let upgrade: UpgradeInfo | undefined;
  let cfg: ReturnType<typeof loadApiConfig>;
  if (upgradeMode) {
    const u = loadUpgradeConfig(values.config);
    cfg = u.cfg;
    upgrade = u.upgrade;
  } else cfg = loadApiConfig(values.config);
  if (values.out) cfg.outDir = path.resolve(values.out);
  if (values['no-probes']) cfg.probes.enabled = false;
  if (values['noise-runs'] !== undefined) {
    const n = Number(values['noise-runs']);
    if (!Number.isInteger(n) || n < 0) throw new Error('--noise-runs must be a whole number >= 0');
    cfg.noiseRuns = n;
  }
  const corpus = loadCorpus(cfg);
  for (const w of corpus.warnings) info(c.yellow(`warning: ${w}`));
  if (values.plan) {
    const plan = {
      old: cfg.old,
      new: cfg.new,
      requests: corpus.main.length,
      probes: corpus.probes.length,
      runs: 2 + cfg.noiseRuns,
      db: cfg.db ? Object.keys(cfg.db.logical) : [],
      sinks: cfg.sinks ? Object.keys(cfg.sinks).filter((k) => k !== 'settleMs') : [],
      roles: cfg.roles.map((r) => r.name),
      outDir: cfg.outDir,
    };
    console.log(JSON.stringify(plan, null, 2));
    return 0;
  }
  const direction = upgrade
    ? {
        from: { framework: upgrade.framework, version: upgrade.from },
        to: { framework: upgrade.framework, version: upgrade.to },
      }
    : undefined;
  const out = await runApiParity(cfg, { toolVersion: VERSION, failOn, direction }, corpus);
  const real = out.findings
    .filter(counts)
    .sort((a, b) => SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity] || a.id.localeCompare(b.id));
  const sev = (s: string) => real.filter((f) => f.severity === s).length;
  const s = out.report.summary as { pass: number; total: number; verdict: string };
  if (values.json) console.log(JSON.stringify(out.agent, null, 2));
  else {
    for (const f of real.slice(0, 20))
      console.log(
        `${f.severity === 'high' ? c.red('HIGH  ') : f.severity === 'medium' ? c.yellow('MEDIUM') : c.dim('LOW   ')} ${f.summary}\n       ${c.dim(f.fixHint)}`,
      );
    if (real.length > 20) console.log(c.dim(`... and ${real.length - 20} more, see findings.json`));
  }
  const nf = out.report.noiseFloor as { status: string; differing?: number; total?: number };
  info(
    `${upgrade ? `${upgrade.framework} ${upgrade.from} -> ${upgrade.to}: ` : ''}${s.verdict === 'pass' ? c.green('MATCH') : c.red('NO MATCH')}: ${s.pass}/${s.total} items pass; ${sev('high')} high, ${sev('medium')} medium, ${sev('low')} low finding(s); noise floor ${nf.status === 'measured' ? `${nf.differing}/${nf.total} differ` : 'not measured'}`,
  );
  for (const f of out.files.filter((x) => /report\.html|findings\.json|proof-report|parity-report/.test(x)))
    info(`${c.green('wrote')} ${f}`);
  return out.exitCode;
}

export const LEGACY_COMMANDS = {
  assess: cmdAssess,
  routes: cmdRoutes,
  doctor: cmdDoctor,
  inventory: cmdInventory,
  capture: cmdCapture,
  bench: cmdBench,
  upgrade: cmdUpgrade,
  selftest: cmdSelftest,
  waivers: cmdWaivers,
  seed: cmdSeed,
  prove: cmdProveDirect,
  report: cmdReport,
  ci: cmdCi,
  badge: cmdBadge,
  init: cmdInit,
  agents: cmdAgents,
  pack: cmdPack,
  docs: cmdDocs,
  poster: cmdPoster,
  new: cmdNew,
  shutdown: cmdShutdown,
};

#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { agentsCommand, initCommand } from './agents/cmd.js';
import { detectProject } from './core/assess/detect.js';
import { renderMarkdown as renderAssessMd, renderCard, renderSvg } from './core/assess/render.js';
import { badgeCommand, ciCommand } from './core/ci/cmd.js';
import { loadConfig, screenByName } from './core/config.js';
import { docsCommand } from './core/docs/check.js';
import {
  discoverRoutes,
  discoveryToOpenApi,
  discoveryToRequests,
  renderDiscovery,
} from './core/frameworks/index.js';
import { newCommand, packCommand } from './core/packs/commands.js';
import { posterCommand } from './core/poster-command.js';
import { writeBothBoard } from './core/report/both.js';
import { writeReport } from './core/report/html.js';
import { type BoardJson, boardToParityReport } from './core/report/parity-report.js';
import { validateParityReport } from './core/schema/validate.js';
import { c, info, setQuiet } from './core/util/log.js';
import { waiversCommand } from './core/waivers/cmd.js';
import { mcpCommand } from './mcp/index.js';
import { loadApiConfig } from './modes/api/config.js';
import { loadCorpus } from './modes/api/corpus/load.js';
import { counts, SEVERITY_RANK } from './modes/api/findings.js';
import { type FailOn, runApiParity } from './modes/api/parity.js';
import { assess } from './modes/app/assess.js';
import { doctor, formatChecks } from './modes/app/doctor.js';
import { doctorAndroid } from './modes/app/doctor-android.js';
import { shutdown } from './modes/app/drivers/ios/simctl.js';
import { applyNoiseFloor, noiseFloorForReport, readNoiseFloor } from './modes/app/noise.js';
import { noiseFloorAndroid } from './modes/app/noise-android.js';
import { noiseFloorCommand } from './modes/app/noise-cmd.js';
import { renderMarkdown as renderFlutterMarkdown } from './modes/app/profiles/flutter/inventory/render.js';
import {
  starterConfig as flutterStarterConfig,
  scanFlutter,
} from './modes/app/profiles/flutter/inventory/scan.js';
import { renderMarkdown } from './modes/app/profiles/rn-expo/inventory/render.js';
import { scanProject, starterConfig } from './modes/app/profiles/rn-expo/inventory/scan.js';
import {
  buildOriginalApp,
  ensureOriginal,
  openSession,
  parity,
  type RunRecord,
  reference,
  seed,
} from './modes/app/run.js';
import {
  buildOriginalAndroidApp,
  ensureOriginalAndroid,
  openAndroidSession,
  parityAndroid,
  referenceAndroid,
  restoreAndroid,
  seedAndroid,
} from './modes/app/run-android.js';
import { selftestCommand } from './modes/app/selftest/cmd.js';
import { webCommand } from './modes/app/web-cli.js';
import { BENCH_HELP, benchCommand } from './modes/bench/cmd.js';
import { loadUpgradeConfig, type UpgradeInfo } from './modes/upgrade/config.js';

const VERSION = '0.2.0-alpha.1';

const HELP = `rewrite-anything ${VERSION} (alias: rwa, nativeany): rewrite an app with any agent, then prove it still works the same.
App mode today: React Native / Expo to SwiftUI, one verified screen at a time (pre-release).

Usage
  rwa assess [dir] [--json|--md] [--svg <file>]
                                          zero-build portability card: framework, size, risks, effort, packs
  rwa routes [dir] [--json|--openapi|--requests] [--framework <id>]
                                          pages, API routes (per verb), server actions, middleware, data layer, auth
                                          for Next.js and React web apps; --openapi / --requests feed the API corpus
  rwa doctor [--device <name|udid>]       check Xcode, simulator, Maestro, ffmpeg
             [--platform android]               Android: adb and a connected device
  rwa inventory [dir] [--out <dir>]       routes, deep links, native modules, port order
                      [--init]                  also write a starter nativeany.config.json
  rwa capture [screen...] [--build]       capture the original app's screens (references)
                    [--refresh]                 recapture even if today's reference exists
  rwa parity <screen...|--all>            build + capture the native screen, diff it
                   [--frames|--no-frames]       element frames: always / never (default: on pixel pass)
                   [--no-build] [--refresh]
  rwa parity api [--config <file>]        API mode (alpha): replay one corpus on OLD and NEW backends, diff
                 [--out <dir>] [--fail-on high|medium|low|none]   responses, DB state, side effects, access
                 [--no-probes] [--noise-runs <n>] [--plan]        exit 0 parity, 2 differences, 1 error
  rwa parity --noise-floor [screen...|--all]
                [--captures <n>] [--offline]  capture the original n times (default 3), compare it with itself,
                                              derive per-mode thresholds; --offline uses recorded captures only
  rwa upgrade [--config <file>] [--out <dir>] [--fail-on high|medium|low|none] [--plan]
                                          upgrade parity (alpha, API): the same service before and after a
                                          framework upgrade, OLD = before, NEW = after (rewrite-anything.upgrade.json)
${BENCH_HELP}
  rwa selftest [--fixture <dir>] [--out <dir>] [--json|--md] [--svg f] [--min-catch <%>] [--compare <selftest.json>] [--docs a.md,b.md]
                                          plant ~27 defects in recorded captures, report the judge's catch rate
                                          (default fixture: examples/streakly-swiftui/trust); exit 2 on regressions
  rwa waivers audit [--config f] [--report f] [--strict] [--json|--md]
                                          list every waiver, mask, offset and tolerance the proof relies on;
                                          exit 1 when one has no (or a placeholder) justification
  rwa seed                                run the config's seed hook (same data in both apps)
  rwa report [--no-gif]                   HTML parity board + red-to-green GIF
  rwa report both <ios-dir> <android-dir> [--out <dir>] [--device <name>]
                                          both-natives board from an iOS and an Android board
  rwa report validate <file>              check a parity report (v0) against the schema
  rwa report convert <board.json>         turn a board.json into a v0 report [--out f] [--config f] [--env k=v]
  rwa ci check <report> [--fail-on high|medium|any|none] [--out comment.md] [--tag t] [--board-url u] [--json]
                                          validate + summarise a report, write the PR comment body;
                                          exit 2 when it fails the threshold (used by the GitHub Action)
  rwa badge <report> [--out <dir>] [--name <base>] [--label <text>]
                                          write a parity badge (SVG + shields.io endpoint JSON)
  rwa pack check [path|--all] [--strict]  check a community pack: schema, files, links, style, status
  rwa pack catalog [--out <file>] [--check]
                                          print the pack catalog (Markdown), or write it to --out
  rwa new pack <from>-to-<to> [--mode app|api] [--maintainer <handle>]
                                          scaffold a community pack in packs/
  rwa new profile <framework> [--mode app|api]
                                          scaffold a framework profile (code) in src/modes/
  rwa docs check [--dir <repo>] [--json]  check Markdown links, anchors and repo paths named in contributor docs
  rwa poster <pack> [--theme dark|light] [--out f.svg] [--size 1280x640]
                                          poster of a pack (.svg or .png), numbers read from its proof report (needs a checkout + npm ci in brand/)
  rwa web capture <url|dir> --flow <f>    screenshots + element trees of a web app at phone size (rwa web -h)
  rwa init [--agent claude|cursor|codex|copilot|all] [--pack <id,...>] [--dir <project>] [--dry-run] [--force]
                                          write agent instructions, skills and MCP config into your project
                                          (never overwrites your files: marked sections, merged JSON)
  rwa agents sync [--check]               regenerate the Claude Code plugin, marketplace and llms-full.txt (repo only)
  rwa mcp                                 MCP server on stdio: assess, inventory, parity_app, parity_api, report_summary,
                                          pack_list, pack_show, waivers_audit (docs/agents.md)
  rwa shutdown                            shut the simulator down (Android: restore night mode, font, demo mode)

Options
  --config <file>   path to nativeany.config.json (default: search upwards)
  --json            machine-readable output where supported
  -q, --quiet       less progress output
  -h, --help        this help
  -v, --version     version

Docs: https://github.com/farisbasha/rewrite-anything`;

async function main(argv: string[]): Promise<number> {
  if (argv[0] === 'web') return webCommand(argv.slice(1));
  if (argv[0] === 'mcp') return mcpCommand(VERSION);
  const { values, positionals } = parseArgs({
    args: argv,
    allowPositionals: true,
    options: {
      config: { type: 'string' },
      device: { type: 'string' },
      platform: { type: 'string' },
      title: { type: 'string' },
      out: { type: 'string' },
      env: { type: 'string', multiple: true },
      from: { type: 'string' },
      to: { type: 'string' },
      init: { type: 'boolean' },
      routes: { type: 'boolean' },
      openapi: { type: 'boolean' },
      requests: { type: 'boolean' },
      framework: { type: 'string' },
      build: { type: 'boolean' },
      'no-build': { type: 'boolean' },
      frames: { type: 'boolean' },
      'no-frames': { type: 'boolean' },
      refresh: { type: 'boolean' },
      all: { type: 'boolean' },
      strict: { type: 'boolean' },
      check: { type: 'boolean' },
      mode: { type: 'string' },
      md: { type: 'boolean' },
      svg: { type: 'string' },
      maintainer: { type: 'string' },
      dir: { type: 'string' },
      theme: { type: 'string' },
      size: { type: 'string' },
      agent: { type: 'string' },
      pack: { type: 'string' },
      cli: { type: 'string' },
      'dry-run': { type: 'boolean' },
      force: { type: 'boolean' },
      'no-gif': { type: 'boolean' },
      'fail-on': { type: 'string' },
      'no-probes': { type: 'boolean' },
      'noise-runs': { type: 'string' },
      plan: { type: 'boolean' },
      'noise-floor': { type: 'boolean' },
      bench: { type: 'string' },
      task: { type: 'string' },
      submission: { type: 'string' },
      seed: { type: 'string' },
      'seed-file': { type: 'string' },
      round: { type: 'string' },
      trust: { type: 'string' },
      result: { type: 'string' },
      cache: { type: 'string' },
      results: { type: 'string' },
      'keep-report': { type: 'boolean' },
      'skip-hidden': { type: 'boolean' },
      'ref-port': { type: 'string' },
      'sub-port': { type: 'string' },
      noise: { type: 'string' },
      captures: { type: 'string' },
      offline: { type: 'boolean' },
      fixture: { type: 'string' },
      tag: { type: 'string' },
      'board-url': { type: 'string' },
      name: { type: 'string' },
      label: { type: 'string' },
      report: { type: 'string' },
      compare: { type: 'string' },
      docs: { type: 'string' },
      'min-catch': { type: 'string' },
      json: { type: 'boolean' },
      quiet: { type: 'boolean', short: 'q' },
      help: { type: 'boolean', short: 'h' },
      version: { type: 'boolean', short: 'v' },
    },
  });
  if (values.version) {
    console.log(VERSION);
    return 0;
  }
  const [cmd, ...rest] = positionals;
  if (values.help || !cmd) {
    console.log(HELP);
    return cmd || values.help ? 0 : 1;
  }
  setQuiet(!!values.quiet);

  switch (cmd) {
    case 'assess': {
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

    case 'routes': {
      const dir = path.resolve(rest[0] ?? '.');
      const d = discoverRoutes(dir, values.framework);
      if (!d) {
        console.error(
          c.red(
            'No supported framework found (Next.js, React web). Point at the project folder, or pass --framework <id>.',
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

    case 'doctor': {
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

    case 'inventory': {
      const dir = path.resolve(rest[0] ?? '.');
      const det = detectProject(dir).detection;
      if (det.kind === 'flutter') {
        const fdir = det.dir === '.' ? dir : path.join(dir, det.dir);
        const finv = scanFlutter(fdir);
        const fout = path.resolve(values.out ?? path.join(fdir, '.nativeany'));
        fs.mkdirSync(fout, { recursive: true });
        fs.writeFileSync(path.join(fout, 'inventory.json'), `${JSON.stringify(finv, null, 2)}\n`);
        fs.writeFileSync(path.join(fout, 'inventory.md'), renderFlutterMarkdown(finv));
        if (values.init) {
          const f = path.join(process.cwd(), 'nativeany.config.json');
          if (fs.existsSync(f)) info(c.yellow(`kept existing ${f}`));
          else {
            fs.writeFileSync(
              f,
              `${JSON.stringify(flutterStarterConfig(finv, fdir, process.cwd()), null, 2)}\n`,
            );
            info(`wrote ${f}`);
          }
        }
        if (values.json) console.log(JSON.stringify(finv, null, 2));
        else console.log(renderFlutterMarkdown(finv));
        info(c.dim(`wrote ${path.join(fout, 'inventory.json')} and inventory.md`));
        return 0;
      }
      const inv = scanProject(dir);
      const out = path.resolve(values.out ?? path.join(dir, '.nativeany'));
      fs.mkdirSync(out, { recursive: true });
      fs.writeFileSync(path.join(out, 'inventory.json'), `${JSON.stringify(inv, null, 2)}\n`);
      fs.writeFileSync(path.join(out, 'inventory.md'), renderMarkdown(inv));
      if (values.init) {
        const f = path.join(process.cwd(), 'nativeany.config.json');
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

    case 'capture': {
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
          info(
            `${c.green('captured')} ${screen.name} ${screen.route} -> ${r.png} (${Math.round(r.ms / 1000)}s)`,
          );
        }
        return 0;
      }
      const s = await openSession(cfg);
      if (values.build) await buildOriginalApp(s);
      else await ensureOriginal(s);
      const screens = rest.length ? rest.map((n) => screenByName(cfg, n)) : cfg.screens;
      for (const screen of screens) {
        const r = await reference(s, screen, { refresh: values.refresh, hierarchy: !values['no-frames'] });
        info(
          `${c.green('captured')} ${screen.name} ${screen.route} -> ${r.png} (${Math.round(r.ms / 1000)}s)`,
        );
      }
      return 0;
    }

    case 'bench':
      return benchCommand(rest, values, VERSION);

    case 'upgrade':
      return apiParity(values, true);

    case 'selftest': {
      const fixture =
        values.fixture ?? path.resolve(import.meta.dirname, '../../examples/streakly-swiftui/trust');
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

    case 'waivers':
      return waiversCommand(rest, {
        config: values.config,
        report: values.report,
        json: values.json,
        md: values.md,
        strict: values.strict,
      });

    case 'seed': {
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

    case 'parity': {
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

    case 'report': {
      if (rest[0] === 'validate') {
        const file = rest[1];
        if (!file) throw new Error('usage: rwa report validate <parity-report.json>');
        const errs = validateParityReport(JSON.parse(fs.readFileSync(path.resolve(file), 'utf8')));
        if (values.json)
          console.log(JSON.stringify({ file, valid: errs.length === 0, errors: errs }, null, 2));
        else if (errs.length) console.log(errs.map((e) => `  - ${e}`).join('\n'));
        info(
          errs.length ? c.red(`INVALID ${file} (${errs.length} problem(s))`) : `${c.green('valid')} ${file}`,
        );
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
          throw new Error(
            'usage: rwa report convert <board.json> [--out <file>] [--config <file>] [--env k=v]',
          );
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

    case 'ci':
      return ciCommand(rest, {
        failOn: values['fail-on'],
        tag: values.tag,
        boardUrl: values['board-url'],
        out: values.out,
        json: values.json,
      });

    case 'badge':
      return badgeCommand(rest, { out: values.out, name: values.name, label: values.label });
    case 'init':
      return initCommand({
        dir: values.dir,
        agent: values.agent,
        pack: values.pack,
        cli: values.cli,
        dryRun: values['dry-run'],
        force: values.force,
        json: values.json,
      });

    case 'agents':
      return agentsCommand(rest, { check: values.check });

    case 'pack':
      return packCommand(rest, {
        all: values.all,
        strict: values.strict,
        json: values.json,
        out: values.out,
        check: values.check,
      });

    case 'docs':
      return docsCommand(rest, { json: values.json, dir: values.dir, strict: values.strict });
    case 'poster':
      return posterCommand(rest, { theme: values.theme, out: values.out, size: values.size });

    case 'new':
      return newCommand(rest, { mode: values.mode, maintainer: values.maintainer, dir: values.dir });

    case 'shutdown': {
      const cfg = loadConfig(values.config);
      if (cfg.platform === 'android') {
        info((await restoreAndroid(cfg)) ? 'restored the device settings' : 'no saved device state');
        return 0;
      }
      const s = await import('./modes/app/drivers/ios/simctl.js').then((m) => m.resolveDevice(cfg.device));
      await shutdown(s.udid);
      info(`shut down ${s.name}`);
      return 0;
    }

    default:
      console.error(`unknown command "${cmd}"\n`);
      console.log(HELP);
      return 1;
  }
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
    `${upgrade ? `${upgrade.framework} ${upgrade.from} -> ${upgrade.to}: ` : ''}${s.verdict === 'pass' ? c.green('PARITY') : c.red('NOT AT PARITY')}: ${s.pass}/${s.total} items pass; ${sev('high')} high, ${sev('medium')} medium, ${sev('low')} low finding(s); noise floor ${nf.status === 'measured' ? `${nf.differing}/${nf.total} differ` : 'not measured'}`,
  );
  for (const f of out.files.filter((x) => /report\.html|findings\.json|parity-report/.test(x)))
    info(`${c.green('wrote')} ${f}`);
  return out.exitCode;
}

main(process.argv.slice(2)).then(
  (code) => process.exit(code),
  (e: unknown) => {
    console.error(c.red(`error: ${e instanceof Error ? e.message : String(e)}`));
    process.exit(1);
  },
);

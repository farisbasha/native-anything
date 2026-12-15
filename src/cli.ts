#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';

import { assess } from './core/assess/assess.js';
import { renderMarkdown as renderAssessMd, renderCard, renderSvg } from './core/assess/render.js';
import { loadConfig, screenByName } from './core/config.js';
import { newCommand, packCommand } from './core/packs/commands.js';
import { writeReport } from './core/report/html.js';
import { type BoardJson, boardToParityReport } from './core/report/parity-report.js';
import { validateParityReport } from './core/schema/validate.js';
import { c, info, setQuiet } from './core/util/log.js';
import { doctor, formatChecks } from './modes/app/doctor.js';
import { shutdown } from './modes/app/drivers/ios/simctl.js';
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

const VERSION = '0.2.0-alpha.1';

const HELP = `rewrite-anything ${VERSION} (alias: rwa, nativeany): rewrite an app with any agent, then prove it still works the same.
App mode today: React Native / Expo to SwiftUI, one verified screen at a time (pre-release).

Usage
  rwa assess [dir] [--json|--md] [--svg <file>]
                                          zero-build portability card: framework, size, risks, effort, packs
  rwa doctor [--device <name|udid>]       check Xcode, simulator, Maestro, ffmpeg
  rwa inventory [dir] [--out <dir>]       routes, deep links, native modules, port order
                      [--init]                  also write a starter nativeany.config.json
  rwa capture [screen...] [--build]       capture the original app's screens (references)
                    [--refresh]                 recapture even if today's reference exists
  rwa parity <screen...|--all>            build + capture the native screen, diff it
                   [--frames|--no-frames]       element frames: always / never (default: on pixel pass)
                   [--no-build] [--refresh]
  rwa seed                                run the config's seed hook (same data in both apps)
  rwa report [--no-gif]                   HTML parity board + red-to-green GIF
  rwa report validate <file>              check a parity report (v0) against the schema
  rwa report convert <board.json>         turn a board.json into a v0 report [--out f] [--config f] [--env k=v]
  rwa pack check [path|--all] [--strict]  check a community pack: schema, files, links, style, status
  rwa pack catalog [--out PACKS.md] [--check]
                                          write PACKS.md (or check it is up to date)
  rwa new pack <from>-to-<to> [--mode app|api] [--maintainer <handle>]
                                          scaffold a community pack in packs/
  rwa new profile <framework> [--mode app|api]
                                          scaffold a framework profile (code) in src/modes/
  rwa shutdown                            shut the simulator down

Options
  --config <file>   path to nativeany.config.json (default: search upwards)
  --json            machine-readable output where supported
  -q, --quiet       less progress output
  -h, --help        this help
  -v, --version     version

Docs: https://github.com/farisbasha/rewrite-anything`;

async function main(argv: string[]): Promise<number> {
  const { values, positionals } = parseArgs({
    args: argv,
    allowPositionals: true,
    options: {
      config: { type: 'string' },
      device: { type: 'string' },
      out: { type: 'string' },
      env: { type: 'string', multiple: true },
      from: { type: 'string' },
      to: { type: 'string' },
      init: { type: 'boolean' },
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
      'no-gif': { type: 'boolean' },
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

    case 'doctor': {
      let device = values.device;
      if (!device) {
        try {
          device = loadConfig(values.config).device;
        } catch {
          /* no config: generic checks */
        }
      }
      const checks = await doctor(device);
      if (values.json) console.log(JSON.stringify(checks, null, 2));
      else console.log(formatChecks(checks));
      return checks.some((k) => k.required && !k.ok) ? 1 : 0;
    }

    case 'inventory': {
      const dir = path.resolve(rest[0] ?? '.');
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

    case 'seed': {
      const cfg = loadConfig(values.config);
      const s = await openSession(cfg);
      await seed(s);
      info('seeded');
      return 0;
    }

    case 'parity': {
      const cfg = loadConfig(values.config);
      const names = values.all ? cfg.screens.map((x) => x.name) : rest;
      if (names.length === 0) throw new Error('name a screen (or --all)');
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
      if (rest[0] === 'convert') {
        const file = rest[1];
        if (!file)
          throw new Error(
            'usage: rwa report convert <board.json> [--out <file>] [--config <file>] [--env k=v]',
          );
        const board = JSON.parse(fs.readFileSync(path.resolve(file), 'utf8')) as BoardJson;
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

    case 'pack':
      return packCommand(rest, {
        all: values.all,
        strict: values.strict,
        json: values.json,
        out: values.out,
        check: values.check,
      });

    case 'new':
      return newCommand(rest, { mode: values.mode, maintainer: values.maintainer, dir: values.dir });

    case 'shutdown': {
      const cfg = loadConfig(values.config);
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

main(process.argv.slice(2)).then(
  (code) => process.exit(code),
  (e: unknown) => {
    console.error(c.red(`error: ${e instanceof Error ? e.message : String(e)}`));
    process.exit(1);
  },
);

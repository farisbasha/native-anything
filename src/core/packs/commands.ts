import fs from 'node:fs';
import path from 'node:path';

import { loadLedgerFor } from '../ledger/ledger.js';
import { c } from '../util/log.js';
import { buildCatalog, renderCatalog, renderIndex } from './catalog.js';
import { type CheckOptions, checkPack, type PackCheckResult } from './check.js';
import { packDoneCommand } from './done.js';
import { boundaryRoot, findPacksRoot, listPackDirs, type PackMode } from './manifest.js';
import { type ProofLang, scaffoldProof } from './proof-scaffold.js';
import { packReady, staleGenerated } from './ready.js';
import {
  scaffoldAdapter,
  scaffoldComparator,
  scaffoldPack,
  scaffoldProfile,
  scaffoldWebProof,
  templatesDir,
} from './scaffold.js';
import { loadWanted } from './wanted.js';

export interface PackFlags {
  out?: string;
  check?: boolean;
  all?: boolean;
  strict?: boolean;
  json?: boolean;
  /** Proof ledger folder (default: RWA_LEDGER, then ./proofs). */
  ledger?: string;
  /** `pack done`: the ref the branch started from. */
  base?: string;
}

/** Folders to check: the given path, or every pack under the repo root (`--all`, or no path outside a pack). */
export function resolveTargets(arg: string | undefined, flags: PackFlags, cwd = process.cwd()): string[] {
  if (arg && !flags.all) {
    const p = path.resolve(cwd, arg);
    // a path to the repo root or to packs/ checks everything in it
    if (!fs.existsSync(path.join(p, 'pack.yaml'))) {
      const root = fs.existsSync(path.join(p, 'packs'))
        ? p
        : path.basename(p) === 'packs'
          ? path.dirname(p)
          : undefined;
      if (root) return listPackDirs(root);
    }
    return [p];
  }
  if (!arg && !flags.all && fs.existsSync(path.join(cwd, 'pack.yaml'))) return [cwd];
  const root = findPacksRoot(arg ? path.resolve(cwd, arg) : cwd);
  if (!root) throw new Error('no packs/ folder found: run from the repository root or pass a pack path');
  return listPackDirs(root);
}

export function formatResult(r: PackCheckResult, cwd = process.cwd()): string {
  const name = r.id ?? path.relative(cwd, r.dir) ?? r.dir;
  const status = r.effective ? [r.effective, ...r.flags].join(', ') : 'invalid';
  const errs = r.findings.filter((f) => f.level === 'error').length;
  const warns = r.findings.length - errs;
  const head = `${r.ok ? c.green('ok  ') : c.red('FAIL')} ${c.bold(name)}  ${status}  ${errs} error(s), ${warns} warning(s)`;
  const lines = r.findings.map(
    (f) =>
      `  ${f.level === 'error' ? c.red('error') : c.yellow('warn ')} ${f.file ? `${f.file}: ` : ''}${f.message}`,
  );
  const notes = (r.freshness?.notes ?? []).map((n) => `  ${c.yellow('flag ')} ${n}`);
  return [head, ...lines, ...notes].join('\n');
}

/** `rwa pack check [path|--all]`. Exit 1 on any error; with --strict also on warnings (including demotion). */
export function packCheck(arg: string | undefined, flags: PackFlags, opts: CheckOptions = {}): number {
  const targets = resolveTargets(arg, flags);
  if (targets.length === 0) throw new Error('no packs found');
  const ledger = opts.ledger ?? loadLedgerFor(boundaryRoot(targets[0]), flags.ledger);
  const results = targets.map((t) => checkPack(t, { ...opts, ledger, strict: flags.strict }));
  const failed = results.some((r) => !r.ok || (flags.strict && r.findings.length > 0));
  if (flags.json) {
    const slim = results.map(({ manifest: _m, ...r }) => ({
      ...r,
      dir: path.relative(process.cwd(), r.dir) || '.',
    }));
    console.log(JSON.stringify({ ok: !failed, packs: slim }, null, 2));
  } else {
    console.log(results.map((r) => formatResult(r)).join('\n\n'));
    if (!ledger.root)
      console.log(
        c.yellow(
          '\nno proof ledger was read, so every pack counts as experimental: run `rwa ledger pull` or pass --ledger <dir>',
        ),
      );
    const stale = staleGenerated(boundaryRoot(targets[0]));
    if (stale?.length)
      console.log(
        c.yellow(
          `\nnote: ${stale.length} generated file(s) are stale (plugin skills, llms-full.txt). CI fails on them: run \`rwa agents sync\` and commit the result. \`rwa pack ready <id>\` lists everything else a pack pull request needs.`,
        ),
      );
    console.log(
      `\n${results.length} pack(s) checked: ${failed ? c.red('problems found') : c.green('all good')}`,
    );
  }
  return failed ? 1 : 0;
}

export function packCommand(rest: string[], flags: PackFlags): number {
  const [sub, ...args] = rest;
  switch (sub) {
    case 'check':
      return packCheck(args[0], flags);
    case 'catalog':
      return packCatalog(flags);
    case 'ready': {
      const ledger = loadLedgerFor(boundaryRoot(path.resolve(args[0] ?? '.')), flags.ledger);
      return packReady(args[0], { ledger });
    }
    case 'done':
      return packDoneCommand(args[0], { base: flags.base });
    default:
      throw new Error(
        'usage: rwa pack check [path|--all] [--strict] [--json] [--ledger <dir>]\n       rwa pack ready <pack-id|path>\n       rwa pack done <pack-id> [--base <ref>]\n       rwa pack catalog [--out <file>] [--check] [--ledger <dir>]',
      );
  }
}

export interface NewFlags {
  mode?: string;
  maintainer?: string;
  dir?: string;
  /** `new proof`: the examples/ folder to copy (default: the gold proof). */
  from?: string;
  /** `new importer|db-adapter|sink|normaliser`: an in-repository adapter with a registry line instead of an external command adapter. */
  builtin?: boolean;
  /** `new proof`: `ts` writes a Dockerfile.new that compiles a TypeScript port inside the image. */
  lang?: string;
}

/** `rwa new pack <from>-to-<to>` and `rwa new profile <framework>`. */
export function newCommand(rest: string[], flags: NewFlags): number {
  const [kind, name] = rest;
  if (kind === 'pack' && name) {
    const packsRoot = flags.dir ? path.resolve(flags.dir) : findPacksRoot(process.cwd());
    const catalogue = packsRoot ? loadWanted(packsRoot) : undefined;
    const wanted = catalogue?.entries.find((e) => e.id === name.trim().toLowerCase());
    const card = wanted ? catalogue?.cards[wanted.proof] : undefined;
    const r = scaffoldPack({
      name,
      mode: flags.mode as PackMode | undefined,
      maintainer: flags.maintainer,
      root: flags.dir,
      wanted,
    });
    console.log(
      `${c.green('created')} ${path.relative(process.cwd(), r.dir) || r.dir} (${r.files.length} files)`,
    );
    console.log(r.files.map((f) => `  ${f}`).join('\n'));
    const id = path.basename(r.dir);
    console.log(
      `\nNext: read ${c.bold('harness/contrib/pack.md')} and its step cards in order (choose the original, pre-register, port, prove, submit). Fill every TODO(pack); ${c.bold(`rwa pack ready ${id}`)} lists what CI checks and ${c.bold(`rwa pack done ${id}`)} the definition of done.`,
    );
    if (flags.mode === 'api')
      console.log(
        `Backend pair: ${c.bold(`rwa new proof ${id}`)} then copies the gold proof folder with unique names and ports.`,
      );
    const api = flags.mode ? flags.mode === 'api' : wanted?.proof === 'api';
    console.log(
      `Gold pack for ${api ? 'backends: packs/express-to-fastify' : 'apps: packs/expo-to-swiftui'}. Guide: docs/packs/WRITING-A-PACK.md`,
    );
    if (wanted) {
      console.log(
        `\nFilled from the wanted catalogue (packs/wanted.yaml): ${wanted.from.name} to ${wanted.to.name}, proof ${wanted.proof}, difficulty ${wanted.difficulty}.`,
      );
      if (card) console.log(`Card of this proof kind: ${c.bold(card)}`);
      if (wanted.gap)
        console.log(
          c.yellow(
            `The judge cannot prove this pair today: ${wanted.gap} The pack stays experimental until that gap is closed.`,
          ),
        );
      if (wanted.note) console.log(`Note: ${wanted.note}`);
      if (wanted.issue)
        console.log(
          `Claim it on https://github.com/farisbasha/rewrite-anything/issues/${wanted.issue} if you have not.`,
        );
    }
    return 0;
  }
  if (kind === 'proof' && name) {
    const r = scaffoldProof({
      pack: name,
      gold: flags.from,
      root: flags.dir,
      lang: flags.lang as ProofLang | undefined,
    });
    console.log(
      `${c.green('created')} ${path.relative(process.cwd(), r.dir) || r.dir} (${r.files.length} files)`,
    );
    console.log(r.files.map((f) => `  ${f}`).join('\n'));
    console.log(
      `\ncontainer prefix ${r.prefix}-*, host ports ${r.ports[0]} (original) and ${r.ports[1]} (port)`,
    );
    for (const n of r.notes) console.log(`note: ${n}`);
    console.log(
      `\nNext: write the port in examples/api-${name}/port/, then \`scripts/api-proof/run.sh examples/api-${name} out\` (Docker, Node 20+, git, curl), then \`rwa pack ready ${name}\`.`,
    );
    return 0;
  }
  if (kind === 'web-proof' && name) {
    const proofName = rest[2];
    if (!proofName)
      throw new Error(
        'usage: rwa new web-proof <pack-id> <name>   (the folder packs/<pack-id>/examples/<name>)',
      );
    const r = scaffoldWebProof({ pack: name, name: proofName, root: flags.dir });
    console.log(
      `${c.green('created')} ${path.relative(process.cwd(), r.dir) || r.dir} (${r.files.length} files)`,
    );
    console.log(r.files.map((f) => `  ${f}`).join('\n'));
    console.log(
      `\nNext: pin the original in build-original.sh, write the port in ${path.relative(process.cwd(), path.join(r.dir, 'port'))}/, fill every TODO(proof), then run gate.sh (docs/web-proofs.md). \`node scripts/web-proof/check.mjs ${path.relative(process.cwd(), r.dir)}\` validates the folder.`,
    );
    return 0;
  }
  if (kind === 'stack' && name) {
    // a stack playbook (stacks/<id>/DISCOVER.md, LEAVING.md, ARRIVING.md) from templates/stack
    if (!/^[a-z0-9][a-z0-9-]*$/.test(name))
      throw new Error('usage: rwa new stack <framework-id> (lower-case, dashes)');
    const root = path.resolve(flags.dir ?? '.');
    const dir = path.join(root, 'stacks', name);
    if (fs.existsSync(dir)) throw new Error(`${path.relative(process.cwd(), dir) || dir} already exists`);
    const tpl = path.join(templatesDir(), 'stack');
    fs.mkdirSync(dir, { recursive: true });
    const files = ['DISCOVER.md', 'LEAVING.md', 'ARRIVING.md'];
    for (const f of files) fs.copyFileSync(path.join(tpl, f), path.join(dir, f));
    console.log(`${c.green('created')} ${path.relative(process.cwd(), dir) || dir} (${files.length} files)`);
    console.log(
      `\nNext: replace every TODO with a fact from a reference app and a quote, then run ${c.bold(`rwa rules lint stacks/${name}`)}. Style: docs/rules/STYLE.md`,
    );
    return 0;
  }
  if (kind === 'eval-task' && name) {
    // a user-harness eval task (evals/harness/tasks/<id>/: task.json + scripted.mjs) from templates/eval-task or --from
    if (!/^[a-z0-9][a-z0-9-]*$/.test(name))
      throw new Error('usage: rwa new eval-task <id> (lower-case, dashes)');
    const root = path.resolve(flags.dir ?? '.');
    const tasks = path.join(root, 'evals', 'harness', 'tasks');
    const dir = path.join(tasks, name);
    if (fs.existsSync(dir)) throw new Error(`${path.relative(process.cwd(), dir) || dir} already exists`);
    const src = flags.from ? path.join(tasks, flags.from) : path.join(templatesDir(), 'eval-task');
    if (!fs.existsSync(path.join(src, 'task.json'))) throw new Error(`no task to copy at ${src}`);
    fs.mkdirSync(dir, { recursive: true });
    for (const f of ['task.json', 'scripted.mjs']) {
      const text = fs.readFileSync(path.join(src, f), 'utf8');
      const out = flags.from
        ? f === 'task.json'
          ? text.replace(`"id": "${flags.from}"`, `"id": "${name}"`)
          : text
        : text.replaceAll('{{ID}}', name);
      fs.writeFileSync(path.join(dir, f), out);
    }
    console.log(
      `${c.green('created')} ${path.relative(process.cwd(), dir) || dir} (task.json, scripted.mjs)`,
    );
    console.log(
      `\nNext: fill every TODO(eval), then ${c.bold(`rwa eval check harness`)} (good scores 100, cheat fails its cheat_fails). Guide: docs/evals.md`,
    );
    return 0;
  }
  if (kind === 'profile' && name) {
    const r = scaffoldProfile({
      framework: name,
      mode: flags.mode as 'app' | 'api' | undefined,
      root: flags.dir,
    });
    console.log(
      `${c.green('created')} ${path.relative(process.cwd(), r.dir) || r.dir} (${r.files.length} files)`,
    );
    console.log(r.files.map((f) => `  ${f}`).join('\n'));
    console.log('\nNext: fill every TODO(profile) and read the README in the new folder.');
    return 0;
  }
  if (kind === 'comparator' && name) {
    const r = scaffoldComparator({ id: name, root: flags.dir });
    console.log(
      `${c.green('created')} ${path.relative(process.cwd(), r.dir) || r.dir} (${r.files.length} files)`,
    );
    console.log(r.files.map((f) => `  ${f}`).join('\n'));
    console.log(
      '\nNext: fill every TODO(comparator), add one line to src/modes/app/comparators/registry.ts, then follow the README in the new folder.',
    );
    console.log('Guide: docs/contributing/comparator.md');
    return 0;
  }
  if (
    (kind === 'importer' ||
      kind === 'db-adapter' ||
      kind === 'sink' ||
      kind === 'normaliser' ||
      kind === 'detector') &&
    name
  ) {
    const r = scaffoldAdapter({ kind, id: name, builtin: flags.builtin, root: flags.dir });
    console.log(
      `${c.green('created')} ${path.relative(process.cwd(), r.dir) || r.dir} (${r.files.length} files)`,
    );
    console.log(r.files.map((f) => `  ${f}`).join('\n'));
    if (flags.builtin) {
      console.log(
        `\nNext: fill every TODO(adapter), then add the registry line to ${r.registryFile}:\n  ${r.registryLine}`,
      );
      console.log('Then: npm test (runs the new test and the registry tests).');
    } else {
      const sample =
        kind === 'importer'
          ? ` --source ${name}/sample.txt --golden ${name}/golden.json`
          : kind === 'normaliser'
            ? ` --source ${name}/sample.json --golden ${name}/golden.json`
            : kind === 'detector'
              ? ` --source ${name}/sample --golden ${name}/golden.json`
              : '';
      console.log(
        `\nNext: ${c.bold(`rwa conformance ${kind}${sample} -- node ${name}/adapter.mjs`)} (all PASS out of the box), then replace the TODO(adapter) parts and run it again.`,
      );
    }
    console.log(kind === 'detector' ? 'Guide: docs/detect.md' : 'Guide: docs/contributing/adapters.md');
    return 0;
  }
  throw new Error(
    'usage: rwa new pack <from>-to-<to> [--mode app|api] [--maintainer <handle>]\n       rwa new proof <pack-id> [--from <examples folder>]\n       rwa new web-proof <pack-id> <name>\n       rwa new profile <framework> [--mode app|api]\n       rwa new eval-task <id> [--from <task>]\n       rwa new comparator <id>\n       rwa new importer|db-adapter|sink|normaliser|detector <id> [--builtin]',
  );
}

/**
 * `rwa pack catalog`: prints the catalog (Markdown) to stdout; `--out <file>` writes it; `--check` (with `--out`) verifies a
 * committed copy is current. `--json` prints the index. The catalog is generated, not committed to the repository.
 */
export function packCatalog(flags: PackFlags, cwd = process.cwd()): number {
  const root = findPacksRoot(cwd);
  if (!root) throw new Error('no packs/ folder found: run from the repository root');
  const entries = buildCatalog(root, { ledger: loadLedgerFor(root, flags.ledger) });
  if (flags.json) {
    process.stdout.write(renderIndex(entries));
    return 0;
  }
  const text = renderCatalog(entries);
  if (!flags.out) {
    if (flags.check) throw new Error('--check needs --out <file> (the committed copy to compare with)');
    process.stdout.write(text);
    return 0;
  }
  const out = path.resolve(cwd, flags.out);
  if (flags.check) {
    const have = fs.existsSync(out) ? fs.readFileSync(out, 'utf8') : '';
    if (have === text) {
      console.log(`${c.green('up to date')} ${path.relative(cwd, out)}`);
      return 0;
    }
    console.error(
      c.red(`${path.relative(cwd, out)} is out of date: run \`rwa pack catalog --out <file>\` and commit it`),
    );
    return 1;
  }
  fs.writeFileSync(out, text);
  console.log(`${c.green('wrote')} ${path.relative(cwd, out)} (${entries.length} pack(s))`);
  return 0;
}

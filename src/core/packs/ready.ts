import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

import { syncAgents } from '../../agents/sync.js';
import { c } from '../util/log.js';
import { type CheckOptions, checkPack } from './check.js';
import { boundaryRoot, findPacksRoot } from './manifest.js';

/** Generated files of the repository (plugin skills, marketplace, llms-full.txt) that no longer match the packs. */
export function staleGenerated(root: string): string[] | undefined {
  // only in a rewrite-anything checkout; a user's project has no plugins/ folder to keep in sync
  if (
    !fs.existsSync(path.join(root, 'packs')) ||
    !fs.existsSync(path.join(root, 'plugins', 'rewrite-anything'))
  )
    return undefined;
  try {
    return syncAgents(root, true).stale;
  } catch {
    return undefined;
  }
}

export interface ReadyItem {
  ok: boolean;
  /** A failing blocking item makes the pull request fail CI. */
  blocking: boolean;
  label: string;
  /** The exact command or action that fixes it. */
  fix?: string;
}

export interface ReadyResult {
  pack: string;
  items: ReadyItem[];
  ready: boolean;
}

/** Locate `packs/<id>` from an id or a path. */
function resolvePack(arg: string | undefined, cwd: string): string {
  if (arg) {
    const asPath = path.resolve(cwd, arg);
    if (fs.existsSync(path.join(asPath, 'pack.yaml'))) return asPath;
    const root = findPacksRoot(cwd);
    if (root && fs.existsSync(path.join(root, 'packs', arg, 'pack.yaml')))
      return path.join(root, 'packs', arg);
    throw new Error(`no pack "${arg}": pass a pack id or the path of a folder with a pack.yaml`);
  }
  if (fs.existsSync(path.join(cwd, 'pack.yaml'))) return cwd;
  throw new Error('usage: rwa pack ready <pack-id|path>');
}

/**
 * Everything a pack pull request needs, in one list, each item with the command that fixes it.
 * Reads files and runs the repository's own checks; never runs anything the pack contributes.
 */
export function packReadiness(
  arg: string | undefined,
  opts: CheckOptions = {},
  cwd = process.cwd(),
): ReadyResult {
  const dir = resolvePack(arg, cwd);
  const root = findPacksRoot(path.dirname(dir)) ?? boundaryRoot(dir);
  const res = checkPack(dir, opts);
  const id = res.id ?? path.basename(dir);
  const items: ReadyItem[] = [];
  const errors = res.findings.filter((f) => f.level === 'error');
  const warns = res.findings.filter((f) => f.level === 'warn');
  items.push({
    ok: errors.length === 0,
    blocking: true,
    label: `pack check: ${errors.length} error(s)`,
    fix: errors.length ? `rwa pack check packs/${id}   (the first error: ${errors[0].message})` : undefined,
  });
  items.push({
    ok: warns.length === 0,
    blocking: false,
    label: `pack check: ${warns.length} warning(s) (todo markers, style, evidence)`,
    fix: warns.length
      ? `rwa pack check packs/${id}   (lists them; they do not fail CI for an experimental pack, --strict makes them fail)`
      : undefined,
  });

  const stale = staleGenerated(root);
  if (stale)
    items.push({
      ok: stale.length === 0,
      blocking: true,
      label: stale.length
        ? `generated files are stale (${stale.length}): CI fails on "plugin, marketplace and llms-full.txt are up to date"`
        : 'generated files (plugin skills, llms-full.txt) are up to date',
      fix: stale.length ? 'rwa agents sync   then commit the files it wrote' : undefined,
    });

  if (res.manifest?.mode === 'api') {
    const proofDir = path.join(root, 'examples', `api-${id}`);
    const check = path.join(root, 'scripts', 'api-proof', 'check.mjs');
    if (!fs.existsSync(path.join(proofDir, 'proof.json'))) {
      items.push({
        ok: false,
        blocking: false,
        label: `no proof folder examples/api-${id}/ yet (a pack without a proof stays experimental, but is hard to review)`,
        fix: `rwa new proof ${id}`,
      });
    } else if (fs.existsSync(check)) {
      const r = spawnSync(process.execPath, [check, proofDir], { encoding: 'utf8' });
      items.push({
        ok: r.status === 0,
        blocking: true,
        label:
          r.status === 0
            ? `proof folder examples/api-${id}/ follows the contract`
            : 'proof folder breaks the contract',
        fix:
          r.status === 0
            ? undefined
            : `node scripts/api-proof/check.mjs examples/api-${id}   (${(r.stderr || r.stdout).trim().split('\n')[0]})`,
      });
    }
    if (fs.existsSync(path.join(proofDir, 'proof.json'))) {
      const reported = ['proof-report.v0.json', 'parity-report.v0.json'].some((n) =>
        fs.existsSync(path.join(proofDir, 'results', n)),
      );
      items.push({
        ok: reported && !!res.manifest.proof?.report,
        blocking: false,
        label: reported
          ? res.manifest.proof?.report
            ? 'showcase report committed and linked in pack.yaml'
            : 'results/ has a report but pack.yaml has no proof.report / proof.board'
          : 'no results/ yet: run the proof and commit its report',
        fix:
          reported && res.manifest.proof?.report
            ? undefined
            : reported
              ? `set proof.report and proof.board in packs/${id}/pack.yaml, then rwa report validate examples/api-${id}/results/proof-report.v0.json`
              : `scripts/api-proof/run.sh examples/api-${id} out   (needs Docker, see docs/api-proofs.md)`,
      });
    }
  }

  items.push({
    ok: true,
    blocking: false,
    label: `the definition of done of a new pack (pre-registration, port log, proof report, defects, not covered): rwa pack done ${id}`,
  });

  const changes = path.join(root, 'changes');
  if (fs.existsSync(changes)) {
    const has = fs
      .readdirSync(changes)
      .some(
        (f) =>
          f.endsWith('.md') &&
          f !== 'README.md' &&
          (f.includes(id) || fs.readFileSync(path.join(changes, f), 'utf8').includes(id)),
      );
    items.push({
      ok: has,
      blocking: false,
      label: has ? `changelog fragment for ${id} found` : 'no changelog fragment mentions this pack',
      fix: has
        ? undefined
        : `add changes/pack-${id}.md (see changes/README.md), or write "no-changelog: <reason>" in the pull request`,
    });
  }
  return { pack: id, items, ready: items.every((i) => i.ok || !i.blocking) };
}

export function packReady(arg: string | undefined, opts: CheckOptions = {}, cwd = process.cwd()): number {
  const r = packReadiness(arg, opts, cwd);
  console.log(c.bold(`pack ${r.pack}: what is left before the pull request`));
  for (const i of r.items) {
    const mark = i.ok ? c.green('done') : i.blocking ? c.red('TODO') : c.yellow('todo');
    console.log(`  ${mark}  ${i.label}`);
    if (i.fix) console.log(`        -> ${i.fix}`);
  }
  console.log(
    `\nThen run once before you push:\n  npm run lint && npm run typecheck && npm test\n  node dist/src/cli.js docs check\nOpen the pull request with the pack template (?template=pack.md). CI shows one required check, \`ci-ok\`; ask in the pull request for the hosted proof (a maintainer adds the \`run-proof\` label).`,
  );
  console.log(
    `\n${r.ready ? c.green('ready: nothing blocks CI') : c.red('not ready: fix the TODO lines (red) first')}`,
  );
  return r.ready ? 0 : 1;
}

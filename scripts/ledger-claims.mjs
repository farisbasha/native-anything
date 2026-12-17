// Who answers for a disagreement between the proof ledger and the repository (scripts/check-proofs.mjs --pr).
//
// The ledger moves without a pull request: a proof that fails today demotes a pack that the README, a poster and a committed
// report still call verified. That is a fact about main, so it must not turn every open pull request red. The rule, for each
// disagreement found on a pull request:
//   fail   it is not there on the base commit with the same ledger (the pull request brought it), or the pull request changes a
//          file that makes the claim, or it changes the code that does this check
//   warn   otherwise
// When the base cannot be read, everything fails. On main every disagreement fails, and ledger-drift.yml keeps one issue open.
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { packBlock } from './readme-facts.mjs';

/**
 * Code that can change what these checks find. The base is checked with the pull request's own code, so a pull request that changes
 * any of it answers for every result. Wide on purpose: src/core must not import src/modes (lint), so a pull request that only
 * touches a mode, a pack, docs or examples still gets the warning.
 */
export const CHECK_CODE = ['scripts/', 'src/core/', 'src/commands/', 'src/cli', 'package.json', 'package-lock.json', 'tsconfig.json'];

/** A path ending in `/` or `-` is a prefix, any other is one file. */
export const touches = (changed, paths) =>
  changed.some((c) => paths.some((p) => (/[/-]$/.test(p) ? c.startsWith(p) : c === p)));

/**
 * findings: [{key, pack, message, about?, paths?}]; base: {changed: [path], keys: Set of finding keys on the base} or undefined
 * when it could not be read; pr: whether this is a pull request at all.
 */
export function decide(findings, base, pr) {
  if (!pr || !base) return { blocking: findings, warnings: [] };
  const all = touches(base.changed, CHECK_CODE);
  const blocks = (f) => all || !f.about || !base.keys.has(f.key) || touches(base.changed, f.paths);
  return { blocking: findings.filter(blocks), warnings: findings.filter((f) => !blocks(f)) };
}

/**
 * Reads the base of the pull request. CI checks out GitHub's merge commit, so its first parent is the base, exactly, and the diff
 * to it is the pull request. Only called when something was found, so a clean run pays nothing.
 */
export function prContext(root, checkScript) {
  return () => {
    const git = (...a) => execFileSync('git', a, { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'rwa-base-'));
    const tree = path.join(tmp, 'tree');
    try {
      git('rev-parse', '--verify', '--quiet', 'HEAD^2'); // not a merge commit: HEAD^1 would not be the base
      // --no-renames: a moved claim counts at its old path and at its new one
      const changed = git('diff', '--name-only', '--no-renames', '-z', 'HEAD^1', 'HEAD').split('\0').filter(Boolean);
      git('worktree', 'add', '--detach', '--quiet', tree, 'HEAD^1');
      if (packBlock(fs.readFileSync(path.join(root, 'README.md'), 'utf8')) !== packBlock(fs.readFileSync(path.join(tree, 'README.md'), 'utf8')))
        changed.push('README.md#packs');
      const out = path.join(tmp, 'base.json');
      const ledger = process.env.RWA_LEDGER ?? path.join(root, 'proofs');
      spawnSync(process.execPath, [checkScript, '--tree', tree, '--json', out], {
        cwd: root,
        encoding: 'utf8',
        env: { ...process.env, RWA_LEDGER: path.resolve(root, ledger) },
      });
      return { changed, keys: new Set(JSON.parse(fs.readFileSync(out, 'utf8')).map((f) => f.key)) };
    } catch (e) {
      console.log(`the base of this pull request could not be checked, so every disagreement fails: ${String(e.message).split('\n')[0]}`);
      return undefined;
    } finally {
      spawnSync('git', ['worktree', 'remove', '--force', tree], { cwd: root });
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  };
}

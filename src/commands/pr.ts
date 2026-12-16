import type { Values } from '../cli-options.js';
import { prReadiness, renderPrReady } from '../core/contrib/ready.js';
import { findContribRoot } from '../core/contrib/types.js';

/**
 * `rwa pr ready [file...] [--base <ref>] [--type <id>] [--no-run] [--no-changelog "<reason>"] [--json]`: what a pull
 * request to this repository still needs. Names the contribution type from the changed paths
 * (harness/contrib/types.yaml), refuses paths outside it and the never-list (judge, workflows, release files, proof
 * results), checks the generated files and the changelog fragment, runs the type's must-pass commands and prints a
 * pull request body. Exit 1 while a TODO or FAIL line is left. Guide: docs/contributing/agents.md.
 */
export function cmdPr(values: Values, rest: string[]): number {
  const [sub, ...files] = rest;
  if (sub !== 'ready')
    throw new Error(
      'usage: rwa pr ready [file...] [--base <ref>] [--type <id>] [--no-run] [--no-changelog "<reason>"] [--json]',
    );
  const root = findContribRoot();
  if (!root)
    throw new Error(
      '`rwa pr ready` checks a pull request to rewrite-anything: run it inside a checkout (it reads harness/contrib/types.yaml)',
    );
  const r = prReadiness({
    root,
    files: files.length ? files : undefined,
    base: values.base,
    type: values.type,
    run: !values['no-run'],
    noChangelog: values['no-changelog'],
    fetch: true,
  });
  if (values.json) console.log(JSON.stringify(r, null, 2));
  else process.stdout.write(renderPrReady(r));
  return r.ready ? 0 : 1;
}

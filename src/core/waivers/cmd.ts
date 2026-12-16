import fs from 'node:fs';
import path from 'node:path';

import { findConfig, loadConfig } from '../config.js';
import { findRoot, hasMigration } from '../harness/layout.js';
import { loadContext, waivers } from '../harness/state.js';
import { c, info } from '../util/log.js';
import { auditWaivers, renderAuditMarkdown } from './audit.js';

export interface WaiversOptions {
  config?: string;
  report?: string;
  json?: boolean;
  md?: boolean;
  strict?: boolean;
}

/** `rwa waivers audit`: list every waiver and offset the proof relies on; exit 1 when one is unjustified. */
/** Waivers of a migration (`rwa waiver propose`), with who decided: a person, `auto`, or nobody yet. */
function harnessRows(): { id: string; status: string; decided: string; reason: string; what: string }[] {
  const root = findRoot(process.cwd());
  if (!hasMigration(root)) return [];
  return [...waivers(loadContext(root)).values()].map((w) => ({
    id: w.id,
    status: w.status,
    decided:
      w.status === 'pending'
        ? 'nobody yet'
        : w.by_person === false
          ? 'auto (not a person)'
          : (w.by ?? 'unknown'),
    reason: w.reason ?? '',
    what: `${w.unit}: ${w.item}: ${w.summary}`,
  }));
}

export function waiversCommand(rest: string[], o: WaiversOptions): number {
  if (rest[0] !== 'audit')
    throw new Error('usage: rwa waivers audit [--config <file>] [--report <file>] [--strict] [--json|--md]');
  const configFile = o.config ? path.resolve(o.config) : findConfig();
  const harness = harnessRows();
  if (!configFile && harness.length) {
    // an API or web migration has no app config: list the migration's waivers only
    if (o.json) console.log(JSON.stringify({ harness }, null, 2));
    else printHarness(harness);
    const pending = harness.filter((h) => h.status === 'pending').length;
    info(`${harness.length} migration waiver(s), ${pending} waiting for a person`);
    return 0;
  }
  if (!configFile) throw new Error('no config found (pass --config)');
  const cfg = loadConfig(configFile);
  const reportFile = o.report
    ? path.resolve(o.report)
    : ([
        ['proof', 'proof-report.v0.json'],
        ['parity', 'parity-report.v0.json'],
      ]
        .map((p) => path.join(cfg.root, ...p))
        .find((f) => fs.existsSync(f)) ?? path.join(cfg.root, 'proof', 'proof-report.v0.json'));
  const report = fs.existsSync(reportFile) ? JSON.parse(fs.readFileSync(reportFile, 'utf8')) : null;
  const result = auditWaivers(cfg, path.relative(process.cwd(), configFile) || configFile, {
    strict: o.strict,
    report,
  });
  if (o.json) console.log(JSON.stringify(harness.length ? { ...result, harness } : result, null, 2));
  else if (o.md) process.stdout.write(renderAuditMarkdown(result));
  else {
    for (const r of result.rows) {
      const tag =
        r.status === 'ok' ? c.green('ok  ') : r.status === 'warn' ? c.yellow('warn') : c.red('FAIL');
      console.log(`${tag} ${r.id.padEnd(26)} ${c.dim(r.origin.padEnd(8))} ${r.what.slice(0, 80)}`);
      for (const p of r.problems)
        console.log(`       ${r.status === 'fail' ? c.red('-') : c.yellow('-')} ${p}`);
    }
  }
  if (!o.json && !o.md) printHarness(harness);
  info(
    `${result.pass ? c.green('WAIVERS OK') : c.red('WAIVER AUDIT FAILED')}: ${result.counts.total} total, ${result.counts.warn} warning(s), ${result.counts.fail} failing`,
  );
  return result.pass ? 0 : 1;
}

function printHarness(rows: ReturnType<typeof harnessRows>): void {
  for (const h of rows) {
    const tag =
      h.status === 'approved' ? c.green('ok  ') : h.status === 'pending' ? c.yellow('wait') : c.dim('rej ');
    console.log(`${tag} ${h.id.padEnd(26)} ${c.dim('harness ')} ${h.what.slice(0, 80)}`);
    console.log(`       ${h.status} by ${h.decided}; why: ${h.reason.slice(0, 100)}`);
  }
}

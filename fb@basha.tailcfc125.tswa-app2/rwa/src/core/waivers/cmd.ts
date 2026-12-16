import fs from 'node:fs';
import path from 'node:path';

import { findConfig, loadConfig } from '../config.js';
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
export function waiversCommand(rest: string[], o: WaiversOptions): number {
  if (rest[0] !== 'audit')
    throw new Error('usage: rwa waivers audit [--config <file>] [--report <file>] [--strict] [--json|--md]');
  const configFile = o.config ? path.resolve(o.config) : findConfig();
  if (!configFile) throw new Error('no config found (pass --config)');
  const cfg = loadConfig(configFile);
  const reportFile = o.report
    ? path.resolve(o.report)
    : path.join(cfg.root, 'parity', 'parity-report.v0.json');
  const report = fs.existsSync(reportFile) ? JSON.parse(fs.readFileSync(reportFile, 'utf8')) : null;
  const result = auditWaivers(cfg, path.relative(process.cwd(), configFile) || configFile, {
    strict: o.strict,
    report,
  });
  if (o.json) console.log(JSON.stringify(result, null, 2));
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
  info(
    `${result.pass ? c.green('WAIVERS OK') : c.red('WAIVER AUDIT FAILED')}: ${result.counts.total} total, ${result.counts.warn} warning(s), ${result.counts.fail} failing`,
  );
  return result.pass ? 0 : 1;
}

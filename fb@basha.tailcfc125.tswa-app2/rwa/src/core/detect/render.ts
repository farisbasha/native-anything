import { c } from '../util/log.js';
import type { DetectReport, Stack } from './types.js';

const pct = (x: number) => `${Math.round(x * 100)}%`;

function stackLines(s: Stack): string[] {
  const head = `${c.bold(s.dir === '.' ? '(root)' : s.dir)}  ${s.framework}${s.version ? ` ${s.version}` : ''}  ${c.dim(`${s.kind}, ${s.language}, ${pct(s.confidence)} sure`)}`;
  const lines = [head];
  const cmd = Object.entries(s.commands)
    .filter(([k]) => k !== 'install')
    .map(([k, v]) => `${k}: ${v}`);
  if (cmd.length) lines.push(`    ${cmd.join('  |  ')}`);
  const facts: string[] = [];
  if (s.ports.length) facts.push(`port ${s.ports.join(', ')}`);
  if (s.database)
    facts.push(
      `db ${[s.database.engines.join('+') || '?', s.database.orm, s.database.urlEnv && `$${s.database.urlEnv}`].filter(Boolean).join(', ')}`,
    );
  if (s.auth.length) facts.push(`auth ${s.auth.join(', ')}`);
  if (s.packageManager) facts.push(s.packageManager);
  if (facts.length) lines.push(`    ${facts.join('  |  ')}`);
  const r = s.routes;
  if (r.source !== 'none')
    lines.push(
      `    routes: ${r.command ?? r.source}${r.files.length ? ` (${r.files.slice(0, 3).join(', ')}${r.files.length > 3 ? `, +${r.files.length - 3}` : ''})` : ''}`,
    );
  lines.push(
    c.dim(
      `    evidence: ${s.evidence
        .slice(0, 3)
        .map((e) => `${e.file} (${e.reason})`)
        .join('; ')}`,
    ),
  );
  if (s.also.length) lines.push(c.dim(`    also matched: ${s.also.join(', ')}`));
  return lines;
}

/** The human-readable `rwa detect` output. */
export function renderDetect(r: DetectReport): string {
  const out: string[] = [];
  const mono = r.monorepo?.tools.length ? ` (${r.monorepo.tools.join(', ')})` : '';
  out.push(
    `${c.bold(r.name)}: ${r.stacks.length === 0 ? 'no project recognised' : `${r.stacks.length} project${r.stacks.length === 1 ? '' : 's'}`}${mono}`,
    '',
  );
  for (const s of r.stacks) out.push(...stackLines(s), '');
  const svc = r.monorepo?.services.filter((s) => s.image) ?? [];
  if (svc.length)
    out.push(c.dim(`compose images: ${svc.map((s) => `${s.name} (${s.image})`).join(', ')}`), '');
  for (const n of r.notes) out.push(c.yellow(`note: ${n}`));
  if (r.detectors.external.length) out.push(c.dim(`external detectors: ${r.detectors.external.join(', ')}`));
  out.push(c.dim('Guesses from files only (nothing was run). Check the commands before relying on them.'));
  return `${out.join('\n')}\n`;
}

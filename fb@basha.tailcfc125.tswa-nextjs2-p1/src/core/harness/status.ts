import fs from 'node:fs';
import path from 'node:path';

import { sha256 } from './journal.js';
import { proofsDir } from './layout.js';
import { type Context, deriveState, type RunData, type State, writeState } from './state.js';

export interface StatusResult {
  state: State;
  /** Problems found by --verify (also in state.problems when they stop work). */
  verify: string[];
  stateEdited: boolean;
}

/**
 * `rwa status`: derive the state, overwrite state.json with it. `verify` also checks every prove record the journal
 * names still exists and has the digest the journal holds, and reports a hand-edited state.json.
 */
export function status(ctx: Context, opts: { verify?: boolean; write?: boolean } = {}): StatusResult {
  const state = deriveState(ctx);
  const verify: string[] = [];
  if (opts.verify) {
    verify.push(...ctx.journalProblems);
    for (const e of ctx.events) {
      if (e.type !== 'run-recorded') continue;
      const d = e.data as unknown as RunData;
      if (!d.record_digest) continue;
      const f = path.join(proofsDir(ctx.root), `${d.run}.json`);
      if (!fs.existsSync(f))
        verify.push(`record-missing: proof record ${d.run} (journal seq ${e.seq}) is not on disk`);
      else if (sha256(fs.readFileSync(f)) !== d.record_digest)
        verify.push(
          `record-edited: proof record ${d.run} does not match the digest in the journal (seq ${e.seq})`,
        );
    }
  }
  let stateEdited = false;
  if (opts.write !== false && ctx.events.length) stateEdited = writeState(ctx.root, state).edited;
  if (opts.verify && stateEdited)
    verify.push('state-edited: state.json differed from the journal; it was rebuilt');
  return { state, verify, stateEdited };
}

const ICON: Record<string, string> = {
  passed: 'ok  ',
  failing: 'FAIL',
  stale: 'old ',
  blocked: 'blk ',
  waiting: 'wait',
  flaky: 'flky',
  todo: '    ',
  porting: '... ',
  proving: '... ',
};

export function renderStatus(r: StatusResult, ctx: Context): string {
  const s = r.state;
  const lines: string[] = [];
  lines.push(`rewrite-anything migration   phase: ${s.phase}   journal: ${ctx.events.length} events`);
  const gates = ctx.table.phases.filter((p) => !p.unit_loop && p.id !== 'signoff').flatMap((p) => p.gates);
  lines.push(`gates  ${gates.map((g) => `${g.id}${s.gates[g.id] ? '+' : '-'}`).join(' ')}`);
  const counts: Record<string, number> = {};
  for (const u of Object.values(s.units)) counts[u.state] = (counts[u.state] ?? 0) + 1;
  lines.push(
    `units  ${
      Object.entries(counts)
        .map(([k, v]) => `${v} ${k}`)
        .join(', ') || 'none (no plan yet)'
    }   waivers ${s.waivers.approved} approved, ${s.waivers.pending} pending`,
  );
  for (const [id, u] of Object.entries(s.units)) {
    const extra = [
      u.attempts ? `attempts ${u.attempts}` : '',
      u.last_run ? `run ${u.last_run}` : '',
      u.claim ? `claimed by ${u.claim.owner}` : '',
      u.stale_because?.join(', ') ?? '',
      u.reason ?? '',
    ].filter(Boolean);
    lines.push(`  ${ICON[u.state] ?? u.state} ${id.padEnd(24)} ${u.state.padEnd(8)} ${extra.join('  ')}`);
  }
  const probs = [...new Set([...s.problems, ...r.verify])];
  if (probs.length) {
    lines.push('problems');
    for (const p of probs) lines.push(`  ${p}`);
  }
  return `${lines.join('\n')}\n`;
}

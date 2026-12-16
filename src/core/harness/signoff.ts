import crypto from 'node:crypto';
import fs from 'node:fs';

import { justificationProblem } from '../waivers/audit.js';
import { validateArtifact } from './artifacts.js';
import { appendEvent, lastOf, sha256 } from './journal.js';
import { harnessFile } from './layout.js';
import { HarnessError } from './loop.js';
import { type ModeOutcome, type ModeRunner, proveUnits } from './prove.js';
import { deriveState, loadContext, problems, waivers } from './state.js';

export interface SignoffGate {
  gate: string;
  ok: boolean;
  detail: string;
}

export interface SignoffResult {
  ok: boolean;
  gates: SignoffGate[];
  handover?: Record<string, unknown>;
}

const PLACEHOLDER = /\b(todo|tbd|fixme|lorem)\b/i;

/** The coverage statement (gate G22): what the proof reaches and what it does not, written by the agent. */
export function readCoverage(root: string): { text?: string; problem?: string } {
  const f = harnessFile(root, 'coverage');
  if (!fs.existsSync(f))
    return {
      problem:
        'write .rewrite-anything/COVERAGE.md: what the proof checks, what it does not reach (external services, timing, devices, anything out of scope) and how that was tested instead',
    };
  const text = fs.readFileSync(f, 'utf8').trim();
  if (text.length < 80 || PLACEHOLDER.test(text))
    return {
      problem: 'COVERAGE.md is a placeholder or too short to tell the user what the proof does not reach',
    };
  return { text };
}

/**
 * `rwa signoff` (gates G18 to G22). Cheap checks first: every unit passed and fresh or blocked with a reason (G18),
 * no pending waiver and every waiver justified (G21), a coverage statement (G22). Then a full re-run of every passed
 * unit from fresh captures (G19) and, in API mode, held-out probes from a seed drawn now (G20). When every gate holds
 * it writes handover.json, HANDOVER.md and `signed-off`.
 */
export async function signoff(
  root: string,
  runner: ModeRunner,
  opts: { by?: string; seed?: string } = {},
): Promise<SignoffResult> {
  const ctx = loadContext(root);
  if (!ctx.events.length)
    throw new HarnessError('no-migration', 'no migration here; start one with: rwa start');
  const plan = ctx.plan;
  if (!plan) throw new HarnessError('no-plan', '.rewrite-anything/plan.json is missing');
  const probs = problems(ctx);
  if (probs.length) throw new HarnessError(probs[0].split(':')[0], probs[0]);
  const s = deriveState(ctx);
  if (s.phase === 'discover' || s.phase === 'plan' || s.phase === 'scaffold')
    throw new HarnessError('not-ready', `the migration is in phase ${s.phase}; follow rwa next first`);
  const gates: SignoffGate[] = [];

  const notDone = Object.entries(s.units).filter(([, u]) => u.state !== 'passed' && u.state !== 'blocked');
  const blocked = Object.entries(s.units).filter(([, u]) => u.state === 'blocked');
  gates.push({
    gate: 'G18',
    ok: notDone.length === 0,
    detail: notDone.length
      ? `not passed: ${notDone.map(([id, u]) => `${id} (${u.state}${u.stale_because ? `: ${u.stale_because.join(', ')}` : ''})`).join(', ')}`
      : `${Object.keys(s.units).length - blocked.length} unit(s) passed and fresh, ${blocked.length} exception(s)`,
  });

  const w = [...waivers(ctx).values()];
  const pending = w.filter((x) => x.status === 'pending');
  const unjustified = w.filter((x) => x.status === 'approved' && justificationProblem(x.reason));
  gates.push({
    gate: 'G21',
    ok: pending.length === 0 && unjustified.length === 0,
    detail: pending.length
      ? `waiting for a person: ${pending.map((x) => x.id).join(', ')} (rwa waiver approve|reject <id>)`
      : unjustified.length
        ? `unjustified: ${unjustified.map((x) => x.id).join(', ')}`
        : `${w.filter((x) => x.status === 'approved').length} approved waiver(s), none pending`,
  });

  const cov = readCoverage(root);
  gates.push({ gate: 'G22', ok: !cov.problem, detail: cov.problem ?? 'COVERAGE.md present' });
  if (gates.some((g) => !g.ok)) return { ok: false, gates };

  // G19 and G20: one fresh run over every passed unit; the held-out seed is drawn now, after the port is final
  const seed = opts.seed ?? crypto.randomBytes(8).toString('hex');
  const ids = Object.entries(s.units)
    .filter(([, u]) => u.state === 'passed')
    .map(([id]) => id);
  let heldout: ModeOutcome['heldout'];
  if (ids.length) {
    const r = await proveUnits(root, ids, runner, {
      by: opts.by,
      heldout: plan.mode === 'api' ? { seed } : undefined,
      purpose: 'G19',
    });
    const orphans = (r.unassigned ?? []).map((x) => `${x} (in no unit's proof)`);
    const failed = r.refused.length
      ? r.refused
      : [
          ...r.verdicts
            .filter((v) => v.verdict !== 'pass')
            .map((v) => `${v.unit} ${v.verdict} (run ${v.run})`),
          ...orphans,
        ];
    gates.push({
      gate: 'G19',
      ok: failed.length === 0,
      detail: failed.length
        ? `the re-run did not pass: ${failed.join(', ')}`
        : `${ids.length} unit(s) passed again on fresh captures`,
    });
    heldout = r.heldout;
  } else
    gates.push({ gate: 'G19', ok: true, detail: 'no passed unit to re-run (every unit is an exception)' });
  if (plan.mode === 'api')
    gates.push({
      gate: 'G20',
      ok: !!heldout,
      detail: heldout
        ? (heldout.note ??
          `held-out probes (seed ${heldout.seed}): ${heldout.probes} probe(s), visible ${pct(heldout.visible)}, held-out ${pct(heldout.held_out)}, gap ${pct(heldout.visible - heldout.held_out)}`)
        : 'held-out probes did not run',
    });
  else gates.push({ gate: 'G20', ok: true, detail: `not applicable in ${plan.mode} mode` });
  if (gates.some((g) => !g.ok)) return { ok: false, gates };

  const after = loadContext(root);
  const st = deriveState(after);
  const approval = lastOf(after.events, (e) => e.type === 'plan-approved');
  const handover: Record<string, unknown> = {
    schema: 'rewrite-anything/handover@0',
    signed_at: new Date().toISOString(),
    mode: plan.mode,
    units: Object.entries(st.units).map(([id, u]) => ({
      id,
      state: u.state,
      run: u.last_run,
      ...(u.reason ? { reason: u.reason } : {}),
    })),
    exceptions: blocked.map(([unit, u]) => ({ unit, reason: u.reason ?? 'blocked' })),
    waivers: w
      .filter((x) => x.status === 'approved')
      .map((x) => ({
        id: x.id,
        reason: x.reason ?? '',
        approved_by: x.by ?? 'unknown',
        by_person: x.by_person !== false,
      })),
    plan_approval: approval
      ? { by: approval.by ?? 'unknown', by_person: approval.data.by_person !== false }
      : null,
    relocks: (st.relocks ?? []).map((r) => ({
      at: r.at,
      reason: r.reason,
      by: r.by,
      changes: r.changes ? r.changes.split(', ') : [],
    })),
    coverage: {
      statement: cov.text as string,
      out_of_scope: (plan.out_of_scope ?? []).map((o) => `${o.what}: ${o.reason}`),
    },
    heldout: heldout
      ? {
          seed: heldout.seed,
          visible: heldout.visible,
          held_out: heldout.held_out,
          gap: Number((heldout.visible - heldout.held_out).toFixed(4)),
          probes: heldout.probes,
        }
      : null,
    rules: st.rules,
    fingerprints: st.fingerprints,
    problems: [
      ...(heldout && heldout.held_out < heldout.visible
        ? [
            `held-out-gap: ${heldout.failing.length} held-out probe(s) differ: ${heldout.failing.slice(0, 5).join(', ')}`,
          ]
        : []),
    ],
    out_of_scope_changes: [
      ...new Set(
        after.events
          .filter((e) => e.type === 'run-recorded')
          .flatMap((e) => (e.data.out_of_scope_changes as string[] | undefined) ?? []),
      ),
    ].sort(),
    attested: false,
    journal_head: after.head,
  };
  const v = validateArtifact(handover, { root, file: harnessFile(root, 'handover') });
  if (v.issues.some((i) => i.severity === 'error'))
    throw new HarnessError('handover-invalid', v.issues.map((i) => `${i.pointer} ${i.message}`).join('; '));
  const text = `${JSON.stringify(handover, null, 2)}\n`;
  fs.writeFileSync(harnessFile(root, 'handover'), text);
  fs.writeFileSync(harnessFile(root, 'handoverMd'), renderHandover(handover, gates));
  for (const g of gates)
    appendEvent(root, 'gate-passed', { gate: g.gate, detail: g.detail }, { by: opts.by });
  appendEvent(root, 'signed-off', { handover_digest: sha256(text), seed }, { by: opts.by });
  return { ok: true, gates, handover };
}

const pct = (x: number) => `${Math.round(x * 1000) / 10}%`;

/** HANDOVER.md: what a person reads before accepting the port. Plain words; the proof's limits stated. */
export function renderHandover(h: Record<string, unknown>, gates: SignoffGate[]): string {
  const units = h.units as { id: string; state: string; run: string | null; reason?: string }[];
  const ex = h.exceptions as { unit: string; reason: string }[];
  const wv = h.waivers as { id: string; reason: string; approved_by: string; by_person: boolean }[];
  const ho = h.heldout as {
    seed: string;
    visible: number;
    held_out: number;
    gap: number;
    probes: number;
  } | null;
  const appr = h.plan_approval as { by: string; by_person: boolean } | null;
  const rl = h.relocks as { at: string; reason: string; by?: string; changes: string[] }[];
  const cov = h.coverage as { statement: string; out_of_scope: string[] };
  const lines = [
    '# Hand-over',
    '',
    `Signed off ${h.signed_at} (${h.mode} mode). Units: ${units.filter((u) => u.state === 'passed').length} passed, ${ex.length} exception(s).`,
    `Proof tier: ${h.attested ? 'attested (run in CI from the base commit)' : 'local, tamper-evident (not attested by CI)'}.`,
    `Plan approved by: ${appr ? (appr.by_person ? appr.by : 'auto, not approved by a person') : 'nobody'}.`,
    '',
    '## Units',
    '',
    '| Unit | State | Last run |',
    '|---|---|---|',
    ...units.map((u) => `| ${u.id} | ${u.state}${u.reason ? `: ${u.reason}` : ''} | ${u.run ?? ''} |`),
    '',
  ];
  if (ex.length)
    lines.push('## Exceptions (not proved)', '', ...ex.map((e) => `- ${e.unit}: ${e.reason}`), '');
  lines.push(
    '## Waivers',
    '',
    ...(wv.length
      ? wv.map(
          (w) =>
            `- ${w.id}, approved by ${w.by_person ? w.approved_by : 'auto (not approved by a person)'}: ${w.reason}`,
        )
      : ['None.']),
    '',
  );
  if (rl.length)
    lines.push(
      '## Judge relocks',
      '',
      ...rl.map((r) => `- ${r.at} by ${r.by ?? '?'}: ${r.reason} (${r.changes.join(', ')})`),
      '',
    );
  lines.push(
    '## Held-out probes',
    '',
    ho
      ? `Seed ${ho.seed}, drawn at sign-off. Visible score ${pct(ho.visible)}, held-out score ${pct(ho.held_out)}, gap ${pct(ho.gap)} over ${ho.probes} probe(s).`
      : 'Not applicable in this mode.',
    '',
    '## What the proof does not cover',
    '',
    cov.statement,
    '',
  );
  if (cov.out_of_scope.length)
    lines.push('Out of scope in the plan:', '', ...cov.out_of_scope.map((o) => `- ${o}`), '');
  const pr = (h.problems as string[]) ?? [];
  if (pr.length) lines.push('## Problems', '', ...pr.map((p) => `- ${p}`), '');
  const oos = (h.out_of_scope_changes as string[]) ?? [];
  if (oos.length) lines.push('## Files changed outside their unit', '', ...oos.map((o) => `- ${o}`), '');
  lines.push('## Gates', '', ...gates.map((g) => `- ${g.gate} ${g.ok ? 'met' : 'OPEN'}: ${g.detail}`), '');
  lines.push(`Journal head: ${h.journal_head}`, '');
  return lines.join('\n');
}

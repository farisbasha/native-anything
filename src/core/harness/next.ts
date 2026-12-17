import { approvalsMode } from './loop.js';
import { type PhaseId, phase } from './phases.js';
import { readCoverage } from './signoff.js';
import {
  type Context,
  deriveState,
  pickUnit,
  planChangedSinceLock,
  type State,
  type UnitStatus,
} from './state.js';

export interface RuleLine {
  id: string;
  level: 'must' | 'should';
  title?: string;
  text: string;
}

/** What the rules engine adds to a step (task 6); empty until it is wired. */
export interface StepRules {
  rules: RuleLine[];
  more: string[];
  /** One line shown with the inputs (the no-pack path, a rule set changed since it was pinned). */
  note?: string;
}

export type RulesFor = (step: { phase: PhaseId | 'done'; unit?: string; ctx: Context }) => StepRules;

export interface NextStep {
  schema: 'rewrite-anything/next@0';
  step: number;
  phase: State['phase'];
  unit: { id: string; state: string; attempts: number; budget: number } | null;
  action: string;
  inputs: string[];
  open_gates: { id: string; title: string; detail?: string }[];
  rules: RuleLine[];
  more_rules: string[];
  produce: { artifact?: string; schema?: string; path?: string } | null;
  check: { command: string; passes_when: string };
  if_blocked: string[];
  recent: string[];
  progress: Record<string, number>;
}

const H = '.rewrite-anything';

function progress(units: Record<string, UnitStatus>, s: State): Record<string, number> {
  const p: Record<string, number> = {
    passed: 0,
    failing: 0,
    stale: 0,
    todo: 0,
    blocked: 0,
    waiting: 0,
    flaky: 0,
  };
  for (const u of Object.values(units)) p[u.state] = (p[u.state] ?? 0) + 1;
  p.waivers_pending = s.waivers.pending;
  p.waivers_approved = s.waivers.approved;
  return p;
}

/**
 * `rwa next`: the one step to do now, chosen from the state by the rule of HARNESS-DESIGN 3.2 (first phase with an
 * open gate; in the unit loop a claimed, then stale, then failing, then the next todo unit). Changes nothing.
 */
export function nextStep(ctx: Context, opts: { unit?: string; rulesFor?: RulesFor } = {}): NextStep {
  const s = deriveState(ctx);
  const t = ctx.table;
  const recent = ctx.events.slice(-3).map((e) => {
    const d = e.data;
    const what = [d.unit, d.gate, d.artifact, d.verdict, d.reason].filter(Boolean).join(' ');
    return `${e.at.slice(0, 16).replace('T', ' ')} ${e.type}${what ? ` ${what}` : ''}${e.by ? ` (by ${e.by})` : ''}`;
  });
  const base = {
    schema: 'rewrite-anything/next@0' as const,
    step: ctx.events.length + 1,
    phase: s.phase,
    inputs: [] as string[],
    open_gates: [] as NextStep['open_gates'],
    rules: [] as RuleLine[],
    more_rules: [] as string[],
    recent,
    progress: progress(s.units, s),
  };
  const done = (x: Omit<NextStep, keyof typeof base | 'unit'> & Partial<NextStep>): NextStep => {
    const r = opts.rulesFor?.({ phase: x.phase ?? s.phase, unit: x.unit?.id, ctx }) ?? {
      rules: [],
      more: [],
    };
    // the whole mode on one page (harness/modes/<mode>.md), read when needed instead of rule text in every step
    const mode = ctx.plan?.mode;
    const page = mode ? [`rwa rules show ${mode}   (${mode} mode: every phase on one page)`] : [];
    const inputs = [...(x.inputs ?? base.inputs), ...page, ...(r.note ? [r.note] : [])];
    return { ...base, unit: null, ...x, inputs, rules: r.rules, more_rules: r.more } as NextStep;
  };
  // problems come first: nothing else is trustworthy until they are fixed
  const broken = s.problems.find((p) => p.startsWith('journal-broken'));
  if (broken)
    return done({
      action: `The journal is broken (${broken}). Restore .rewrite-anything/journal.jsonl from git; never edit it by hand.`,
      produce: null,
      check: { command: 'rwa status --verify', passes_when: 'no journal-broken line' },
      if_blocked: ['Tell the user: the migration record was changed outside rwa.'],
    });
  const orig = s.problems.find((p) => p.startsWith('original-changed'));
  if (orig)
    return done({
      action:
        'The original changed since gate G3. Undo every change to the original (it is the reference, kernel K2), e.g. git checkout -- <original folder>.',
      produce: null,
      check: { command: 'rwa status', passes_when: 'no original-changed problem' },
      if_blocked: [
        "If the change is the owner's on purpose, they run: rwa start --check (records a new original; every passed unit becomes stale)",
      ],
    });
  const judge = s.problems.find((p) => p.startsWith('judge-config-changed'));
  if (judge)
    return done({
      action: `${judge}. Undo your change to the judge config (kernel K4). An accepted difference goes through rwa waiver propose.`,
      produce: null,
      check: { command: 'rwa status', passes_when: 'no judge-config-changed problem' },
      if_blocked: [
        'rwa waiver propose --unit <unit> --finding <id> --reason "..."   (a person decides)',
        'A person who wants the config change runs: rwa judge relock --reason "..." (every passed unit becomes stale)',
      ],
    });
  const openOf = (id: PhaseId) =>
    phase(t, id)
      .gates.filter((g) => !s.gates[g.id])
      .map((g) => ({ id: g.id, title: g.title, detail: g.check }));
  if (s.phase === 'discover') {
    const open = openOf('discover');
    const g1 = open.some((g) => g.id === 'G1');
    return done({
      open_gates: open,
      inputs: [`${H}/detect.json`, 'stacks/<id>/DISCOVER.md (rwa rules show)'],
      action: g1
        ? `${phase(t, 'discover').do} Write ${H}/discovery.json (schema rewrite-anything/discovery@0), starting from ${H}/detect.json, then validate it.`
        : 'Prove the original starts and answers with its confirmed run command.',
      produce: g1
        ? { artifact: 'discovery', schema: 'rewrite-anything/discovery@0', path: `${H}/discovery.json` }
        : null,
      check: g1
        ? {
            command: `rwa validate ${H}/discovery.json`,
            passes_when: 'ok, no error (quotes resolve: gate G1)',
          }
        : { command: 'rwa start --check', passes_when: 'the original answered; gates G2 and G3 recorded' },
      if_blocked: ['Put what you cannot find out in discovery.json "unknowns" with "blocks"; tell the user.'],
    });
  }
  if (s.phase === 'plan') {
    const open = openOf('plan');
    if (open.some((g) => g.id === 'G4'))
      return done({
        open_gates: open,
        inputs: [`${H}/discovery.json`],
        action: `${phase(t, 'plan').do} Write ${H}/plan.json, then validate it.`,
        produce: { artifact: 'plan', schema: 'rewrite-anything/plan@0', path: `${H}/plan.json` },
        check: {
          command: `rwa validate ${H}/plan.json`,
          passes_when: 'ok: every route or screen covered or out of scope (G4)',
        },
        if_blocked: ['List what cannot be proved under out_of_scope with a reason.'],
      });
    const auto = approvalsMode(ctx) === 'auto';
    return done({
      open_gates: open,
      inputs: [`${H}/plan.json`],
      action: auto
        ? 'Approvals are auto: run rwa approve plan (recorded as "not approved by a person").'
        : 'Stop and ask the user to review .rewrite-anything/plan.json and run rwa approve plan in their terminal. Do not run it yourself.',
      produce: null,
      check: { command: 'rwa approve plan', passes_when: 'plan-approved recorded for the current plan (G7)' },
      if_blocked: ['Change the plan if the user asks, validate it again, ask again.'],
    });
  }
  if (s.phase === 'scaffold' && planChangedSinceLock(ctx))
    return done({
      open_gates: openOf('scaffold'),
      inputs: [`${H}/plan.json`, `${H}/judge.lock`],
      action: `The plan changed after the judge was locked, and the new plan is approved. Prove the rig again for it: rwa judge relock --reason "<what changed in the plan and why>". It builds and starts both sides, checks the seed, captures one unit on both sides, measures the noise floor and renews the lock. (rwa judge lock says already-locked here; relock is the way.)`,
      produce: null,
      check: {
        command: 'rwa judge relock --reason "<what changed in the plan>"',
        passes_when:
          'gates G8, G9, G10, G5 and G6 recorded again for the new plan; judge-relocked in the journal',
      },
      if_blocked: [
        'If a side will not start or seed, fix the config or the port skeleton; never the original.',
        'If the plan change also loosened the judge config, a person runs the relock (approvals human).',
      ],
    });
  if (s.phase === 'scaffold')
    return done({
      open_gates: openOf('scaffold'),
      inputs: [`${H}/plan.json`],
      action: `${phase(t, 'scaffold').do} Then run rwa judge lock: it builds and starts both sides, checks the seed, captures one unit on both sides, measures the noise floor and locks the judge config.`,
      produce: { artifact: 'mapping', schema: 'rewrite-anything/mapping@0', path: `${H}/mapping.json` },
      check: { command: 'rwa judge lock', passes_when: 'gates G8, G9, G10, G5 and G6 recorded' },
      if_blocked: [
        'If a side will not start or seed, fix the config or the port skeleton; never the original.',
      ],
    });
  if (s.phase === 'signoff' || s.phase === 'done') {
    const cov = s.phase === 'signoff' ? readCoverage(ctx.root).problem : undefined;
    return done({
      action:
        s.phase === 'done'
          ? 'The migration is signed off. Tell the user what the proof does not cover (HANDOVER.md).'
          : `Every unit is passed or blocked. ${cov ? `First: ${cov}. Then run` : 'Run'} rwa signoff: it re-runs everything from fresh captures, the held-out probes and the waiver audit, and writes the hand-over.`,
      produce:
        s.phase === 'done'
          ? null
          : cov
            ? { artifact: 'coverage statement', path: `${H}/COVERAGE.md` }
            : { artifact: 'handover', schema: 'rewrite-anything/handover@0', path: `${H}/handover.json` },
      check: { command: 'rwa signoff', passes_when: 'gates G18 to G22 met; handover.json written' },
      if_blocked: ['A unit that cannot pass: rwa block <unit> --reason "..." and list it as an exception.'],
    });
  }
  // unit loop
  const id = pickUnit(ctx, s.units, opts.unit) as string;
  const u = s.units[id];
  const plan = ctx.plan;
  const pu = plan?.units.find((x) => x.id === id);
  const unit = { id, state: u.state, attempts: u.attempts, budget: t.attempt_budget };
  const prove = {
    command: `rwa prove ${id}`,
    passes_when: 'PASS, with the locked judge config, on a fresh reset and capture of both sides',
  };
  const ifBlocked = [
    `rwa waiver propose --unit ${id} --finding <id> --reason "..."   (a person decides)`,
    `rwa block ${id} --reason "..."   (after honest attempts)`,
  ];
  const paths = pu
    ? `${pu.port_paths.map((p) => `${plan?.port.dir}/${p}`).join(', ')}${plan?.shared_paths?.length ? ` or the shared paths` : ''}`
    : '';
  if (u.state === 'waiting')
    return done({
      phase: 'prove',
      unit,
      action: `${id} passed using a waiver nobody approved yet (${u.reason}). Ask the user to run rwa waiver approve <id>, or work on another unit (rwa next --unit <id>).`,
      produce: null,
      check: { command: 'rwa status', passes_when: `${id} is passed` },
      if_blocked: ifBlocked,
    });
  if (u.state === 'stale')
    return done({
      phase: 'prove',
      unit,
      action: `${id} passed before, but it is stale (${(u.stale_because ?? []).join(', ')}). Prove it again: rwa prove ${id}`,
      produce: null,
      check: prove,
      if_blocked: ifBlocked,
    });
  if (u.state === 'failing' || u.state === 'flaky')
    return done({
      phase: 'fix',
      unit,
      inputs: u.last_run ? [`${H}/proofs/${u.last_run}.json`] : [],
      action:
        u.state === 'flaky'
          ? `${id} is flaky: ${u.reason}. Find the nondeterminism (time, random, ordering, a missing reset) in the port, fix it, then: rwa prove ${id}`
          : `Fix the first finding in the port, then run: rwa prove ${id}\n  ${u.reason ?? ''}`.trimEnd(),
      produce: { artifact: 'port change', path: paths },
      check: prove,
      if_blocked: ifBlocked,
    });
  // a claim matters only when several agents work at once: ask for one when someone holds a unit
  const others = !u.claim && Object.values(s.units).some((x) => x.claim);
  return done({
    phase: 'port',
    unit,
    inputs: [`${H}/plan.json#${id}`],
    action: `${others ? `Other agents hold units: claim this one first (rwa claim ${id} --as <name>). ` : ''}Port unit ${id}${pu?.title ? ` (${pu.title})` : ''}: read the original for ${pu?.covers.join(', ')} and everything it uses, write the port under ${paths}, then rwa prove ${id}.`,
    produce: { artifact: 'port code', path: paths },
    check: prove,
    if_blocked: ifBlocked,
  });
}

export function renderNext(n: NextStep): string {
  const head = `rewrite-anything: step ${n.step} of this migration        phase: ${n.phase}${n.unit ? `   unit: ${n.unit.id} (attempt ${n.unit.attempts + 1} of ${n.unit.budget})` : ''}`;
  const out = [head, ''];
  if (n.recent.length) {
    out.push('LAST');
    for (const r of n.recent) out.push(`  ${r}`);
    out.push('');
  }
  out.push('DO NOW');
  for (const l of n.action.split('\n')) out.push(`  ${l}`);
  if (n.open_gates.length)
    out.push(`  open gates: ${n.open_gates.map((g) => `${g.id} ${g.title}`).join('; ')}`);
  if (n.inputs.length) out.push('', 'READ', ...n.inputs.map((i) => `  ${i}`));
  // no section when no stack, pack or local rule matched: the kernel always applies
  if (n.rules.length || n.more_rules.length) {
    out.push('', 'RULES FOR THIS STEP (kernel K1-K10 always apply)');
    for (const r of n.rules) out.push(`  ${r.id}  ${r.text.split('\n').join('\n      ')}`);
    if (n.more_rules.length) out.push(`  more: ${n.more_rules.join(', ')}   (rwa rules show <id>)`);
  }
  if (n.produce)
    out.push(
      '',
      'PRODUCE',
      `  ${[n.produce.artifact, n.produce.path, n.produce.schema ? `(${n.produce.schema})` : ''].filter(Boolean).join('  ')}`,
    );
  out.push('', 'HOW IT IS CHECKED', `  ${n.check.command}  ->  ${n.check.passes_when}`);
  if (n.if_blocked.length) {
    out.push('', 'IF YOU CANNOT');
    for (const b of n.if_blocked) out.push(`  ${b}`);
  }
  const p = n.progress;
  out.push(
    '',
    `PROGRESS  units ${p.passed} passed, ${p.failing} failing, ${p.stale} stale, ${p.todo} todo, ${p.blocked} blocked   waivers ${p.waivers_approved} approved, ${p.waivers_pending} pending`,
  );
  return `${out.join('\n')}\n`;
}

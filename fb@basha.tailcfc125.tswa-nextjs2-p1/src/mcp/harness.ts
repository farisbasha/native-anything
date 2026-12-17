import fs from 'node:fs';
import path from 'node:path';

import { validateArtifactFile } from '../core/harness/artifacts.js';
import { findRoot, hasMigration } from '../core/harness/layout.js';
import { nextStep } from '../core/harness/next.js';
import { phase as phaseOf } from '../core/harness/phases.js';
import {
  migrationRuleFiles,
  packageRoot,
  rulesForStep,
  rulesHook,
  stepFacts,
} from '../core/harness/rule-sources.js';
import { loadRuleFiles } from '../core/harness/rules.js';
import { loadContext } from '../core/harness/state.js';
import { status } from '../core/harness/status.js';
import { runCli } from './exec.js';
import type { PromptDef, ResourceTemplateDef, ToolDef } from './protocol.js';
import { json, text } from './tools.js';

/**
 * The migration harness over MCP (HARNESS-DESIGN 2.6): the same content as `rwa next`, `rwa rules`, `rwa validate`,
 * `rwa prove` and `rwa status`, for agents that work through tools. Reads run in process; `prove` and `validate`
 * spawn the CLI, so the journal is only ever written by rwa commands.
 */

const cwdProp = {
  type: 'string',
  description:
    'The migration folder (absolute). Default: the nearest folder up from the server folder with a journal.',
};

const rootOf = (args: Record<string, any>) => findRoot(path.resolve(args.cwd ?? process.cwd()));
const noMigration = (root: string) =>
  text(
    `No migration in ${root}. Start one in the project folder: rwa start (then call next_step).`,
    undefined,
    true,
  );

/** The step `rwa next --json` prints, for the same state. */
export function nextStepJson(root: string, unit?: string): Record<string, unknown> {
  const ctx = loadContext(root);
  status(ctx);
  return nextStep(ctx, { unit, rulesFor: rulesHook }) as unknown as Record<string, unknown>;
}

export function buildHarnessTools(): ToolDef[] {
  return [
    {
      name: 'next_step',
      title: 'The step to do now',
      description:
        'The one step of the migration to do now: phase, unit, action, the rules for the step, the file to produce and the check that decides it (rewrite-anything/next@0, the same as `rwa next --json`). Call it at the start and after every step.',
      inputSchema: {
        type: 'object',
        properties: { cwd: cwdProp, unit: { type: 'string', description: 'Work on this unit instead.' } },
      },
      annotations: { readOnlyHint: true, idempotentHint: true },
      async handler(args) {
        const root = rootOf(args);
        if (!hasMigration(root)) return noMigration(root);
        return json(nextStepJson(root, args.unit));
      },
    },
    {
      name: 'rules_for',
      title: 'Rules for a step, or one rule',
      description:
        'With `id`: one rule in full (K4, fix.01, express/run.01, express-to-fastify/query.04). Without: the rule bundle for the current step and the ids that did not fit, as `rwa rules --for-step --json`.',
      inputSchema: {
        type: 'object',
        properties: { cwd: cwdProp, id: { type: 'string' }, unit: { type: 'string' } },
      },
      annotations: { readOnlyHint: true, idempotentHint: true },
      async handler(args) {
        const root = rootOf(args);
        if (args.id) {
          const r = findRule(root, args.id);
          return r
            ? json(r as unknown as Record<string, unknown>)
            : text(`No rule ${args.id}`, undefined, true);
        }
        if (!hasMigration(root)) return noMigration(root);
        const ctx = loadContext(root);
        const n = nextStep(ctx, { unit: args.unit });
        const { bundle, facts } = rulesForStep(ctx, n.phase, n.unit?.id ?? undefined);
        return json({ facts, ...bundle } as unknown as Record<string, unknown>);
      },
    },
    {
      name: 'validate_artifact',
      title: 'Validate a migration file',
      description:
        'Checks discovery.json, plan.json, mapping.json, journal.jsonl, a next step or a hand-over by its schema field: schema, quotes, coverage, mapping rows. Every issue has a code, a JSON pointer and a fix. On success it is recorded (a gate may open); same as `rwa validate <file>`.',
      inputSchema: {
        type: 'object',
        properties: { cwd: cwdProp, file: { type: 'string', description: 'Path relative to cwd.' } },
        required: ['file'],
      },
      annotations: { idempotentHint: true },
      async handler(args, ctx) {
        const cwd = path.resolve(args.cwd ?? process.cwd());
        if (!fs.existsSync(path.resolve(cwd, args.file)))
          return text(`File not found: ${args.file}`, undefined, true);
        const r = await runCli(['validate', args.file, '--json'], {
          cwd,
          signal: ctx.signal,
          timeoutMs: 60_000,
        });
        try {
          return json(JSON.parse(r.stdout), r.code !== 0);
        } catch {
          // fall back to the in-process check (nothing recorded)
          const v = validateArtifactFile(path.resolve(cwd, args.file));
          return json(v as unknown as Record<string, unknown>, !v.ok);
        }
      },
    },
    {
      name: 'prove',
      title: 'Prove units',
      description:
        'Proves plan units on fresh captures of both sides and records the run (same as `rwa prove <unit>...`). Refuses a changed original or judge config. Returns the verdicts, the first findings and the next step. Slow: minutes for an app.',
      inputSchema: {
        type: 'object',
        properties: {
          cwd: cwdProp,
          units: { type: 'array', items: { type: 'string' }, description: 'Unit ids; empty with all=true.' },
          all: { type: 'boolean' },
        },
      },
      annotations: { openWorldHint: true },
      async handler(args, ctx) {
        const root = rootOf(args);
        if (!hasMigration(root)) return noMigration(root);
        const a = ['prove', ...((args.units as string[] | undefined) ?? [])];
        if (args.all) a.push('--all');
        if (a.length === 1) return text('Name units, or pass all: true.', undefined, true);
        const r = await runCli(a, { cwd: root, signal: ctx.signal, timeoutMs: 60 * 60_000 });
        return json(
          {
            exit: r.code,
            output: `${r.stdout}${r.stderr}`.trim().split('\n').slice(-40).join('\n'),
            next: nextStepJson(root),
          },
          r.code === 1,
        );
      },
    },
    {
      name: 'status',
      title: 'Where the migration stands',
      description:
        'Phase, gates, every unit with its state, waivers, relocks and problems, derived from the journal (rewrite-anything/state@0, as `rwa status --json`). `verify` also replays the hash chain and the prove records.',
      inputSchema: { type: 'object', properties: { cwd: cwdProp, verify: { type: 'boolean' } } },
      annotations: { readOnlyHint: true, idempotentHint: true },
      async handler(args) {
        const root = rootOf(args);
        if (!hasMigration(root)) return noMigration(root);
        const r = status(loadContext(root), { verify: !!args.verify });
        return json(
          (args.verify ? { ...r.state, verify: r.verify } : r.state) as unknown as Record<string, unknown>,
        );
      },
    },
  ];
}

function findRule(root: string, id: string) {
  const mine = hasMigration(root) ? migrationRuleFiles(root, stepFacts(loadContext(root), 'plan').pack) : [];
  const all = [...mine, ...loadRuleFiles(['harness', 'stacks', 'packs', 'dist/packs'], packageRoot())];
  return all.flatMap((f) => f.rules).find((r) => r.id === id || r.short === id);
}

export function buildHarnessResources(cwd: string): {
  state: () => string;
  templates: ResourceTemplateDef[];
} {
  const root = () => findRoot(cwd);
  return {
    state: () => {
      const r = root();
      if (!hasMigration(r)) return JSON.stringify({ error: `no migration in ${r}; run rwa start` });
      return JSON.stringify(status(loadContext(r)).state, null, 2);
    },
    templates: [
      {
        uriTemplate: 'rwa://rules/{id}',
        name: 'A rule',
        description:
          'One rule in full by id: K4, fix.01, api.prove.03, express/run.01, express-to-fastify/query.04.',
        mimeType: 'application/json',
        read: ({ id }) => {
          const r = findRule(root(), id);
          if (!r) throw new Error(`no rule ${id}`);
          return JSON.stringify(r, null, 2);
        },
      },
      {
        uriTemplate: 'rwa://phase/{id}',
        name: 'A phase',
        description:
          'One phase of the migration: what to do, its artifact and its gates (harness/phases.yaml).',
        mimeType: 'application/json',
        read: ({ id }) => {
          const r = root();
          const ctx = loadContext(r);
          const p = phaseOf(ctx.table, id as never);
          return JSON.stringify(p, null, 2);
        },
      },
    ],
  };
}

const START = `Migrate this project with rewrite-anything. A script decides when each step is done, not you.
1. If there is no .rewrite-anything/journal.jsonl yet, run \`rwa start\` in the project folder (ask me which target framework if it is not clear).
2. Call the next_step tool and do exactly what it says: the action, the file to produce, the check. Follow the rules it lists.
3. Call next_step again after each step. Stop and ask me when it says a person must decide (approve the plan, a waiver, a relock).`;

export const HARNESS_PROMPTS: PromptDef[] = [
  {
    name: 'rwa-start',
    title: 'Start a migration',
    description: 'Start a rewrite-anything migration in this project and follow next_step.',
    arguments: [{ name: 'to', description: 'Target framework id (fastify, swiftui, react, ...).' }],
    text: (a) => `${START}${a.to ? `\nThe target is ${a.to}: \`rwa start --to ${a.to}\`.` : ''}`,
  },
  {
    name: 'rwa-resume',
    title: 'Resume the migration',
    description: 'Pick up a migration where it stopped: next_step lists what happened last.',
    text: () =>
      'Resume the rewrite-anything migration in this project. Call next_step, read its `recent` list so you do not redo work, then do the step it names. Call next_step again after each step.',
  },
  {
    name: 'rwa-port-unit',
    title: 'Port one unit',
    description: 'Port and prove one unit of the plan.',
    arguments: [{ name: 'unit', description: 'Unit id from plan.json.', required: true }],
    text: (a) =>
      `Port unit ${a.unit} of the rewrite-anything plan. Call next_step with unit "${a.unit}", claim the unit if it says so, port it following the rules listed, then call the prove tool with units ["${a.unit}"]. Fix the first finding and prove again until PASS, or block the unit with a reason. Never edit the original or the judge config.`,
  },
];

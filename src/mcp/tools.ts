import fs from 'node:fs';
import path from 'node:path';
import { initAuto } from '../agents/auto.js';
import { findConfig, loadConfig } from '../core/config.js';
import { detectStacks } from '../core/detect/engine.js';
import { describeFound, pickStack } from '../core/detect/pick.js';
import { buildPlan } from '../core/detect/plan.js';
import {
  listPlaybooks,
  PLAYBOOK_FILES,
  type PlaybookFile,
  playbookFor,
  readPlaybook,
} from '../core/discover/playbooks.js';
import { assess } from '../modes/app/assess.js';
import { scanProject } from '../modes/app/profiles/rn-expo/inventory/scan.js';
import { runCli } from './exec.js';
import { listPacks, showPack } from './packs.js';
import type { ResourceDef, ToolContext, ToolDef, ToolResult } from './protocol.js';
import { summarize } from './summary.js';

const MAX_TEXT = 60_000;

export const text = (s: string, structured?: Record<string, unknown>, isError = false): ToolResult => ({
  content: [
    {
      type: 'text',
      text:
        s.length > MAX_TEXT
          ? `${s.slice(0, MAX_TEXT)}\n... truncated (${s.length - MAX_TEXT} more characters)`
          : s,
    },
  ],
  structuredContent: structured,
  isError: isError || undefined,
});
export const json = (o: Record<string, unknown>, isError = false): ToolResult =>
  text(JSON.stringify(o, null, 2), o, isError);

const cwdProp = {
  type: 'string',
  description: 'Project folder to run in (absolute path). Defaults to the folder the server was started in.',
};
const configProp = {
  type: 'string',
  description: 'Path to rewrite-anything.config.json, relative to cwd. Default: search upwards from cwd.',
};

const resolveCwd = (args: Record<string, any>): string => path.resolve(args.cwd ?? process.cwd());

function parseJson(s: string): unknown {
  try {
    return JSON.parse(s);
  } catch {
    return undefined;
  }
}

const lastLines = (s: string, n = 12): string => s.trim().split('\n').slice(-n).join('\n');

/** findings.json of the newest parity_api run in this server session (config may live anywhere). */
const session: { lastFindings?: string } = {};

export function buildTools(): ToolDef[] {
  return [
    {
      name: 'detect',
      title: 'Detect the stack',
      description:
        'Every project in a folder (monorepos included): language, framework and version, kind (mobile-app, web-app, backend, library, monorepo-part), build/run/test/reset commands, ports, database + ORM, auth, package manager, confidence 0-1 and file evidence. Reads files only, runs nothing, takes seconds. Start here, then confirm the stack with the user.',
      inputSchema: {
        type: 'object',
        properties: { dir: { type: 'string', description: 'Folder to scan (absolute). Default: cwd.' } },
      },
      annotations: { readOnlyHint: true, idempotentHint: true },
      async handler(args) {
        const dir = path.resolve(args.dir ?? process.cwd());
        if (!fs.existsSync(dir)) return text(`Folder not found: ${dir}`, undefined, true);
        return json(detectStacks(dir) as unknown as Record<string, unknown>);
      },
    },
    {
      name: 'plan',
      title: 'Plan the rewrite',
      description:
        'For every app or service in a folder: rewrite targets, the packs that cover them with their proof status, the proof mode (app, api, web) and the exact next commands. Read-only. Use after detect; pass `to` to plan for one target.',
      inputSchema: {
        type: 'object',
        properties: {
          dir: { type: 'string', description: 'Folder to scan (absolute). Default: cwd.' },
          to: {
            type: 'string',
            description: 'Target framework id (swiftui, jetpack-compose, expo, react, express, fastify...).',
          },
        },
      },
      annotations: { readOnlyHint: true, idempotentHint: true },
      async handler(args) {
        const dir = path.resolve(args.dir ?? process.cwd());
        if (!fs.existsSync(dir)) return text(`Folder not found: ${dir}`, undefined, true);
        return json(
          buildPlan(detectStacks(dir), { to: args.to, root: dir }) as unknown as Record<string, unknown>,
        );
      },
    },
    {
      name: 'init_auto',
      title: 'Write the starter config',
      description:
        'Zero setup after the user confirmed the stack and target: writes rewrite-anything.config.json for the detected stack (api: start/stop/reset, ports, corpus, database skeleton; app: screens; web: flow file) and the agent files, and returns every guess with its confidence plus what is left to fill. Never overwrites a config the user edited; nothing is run. dryRun shows the actions without writing.',
      inputSchema: {
        type: 'object',
        properties: {
          dir: {
            type: 'string',
            description: 'Project root where the config is written (absolute). Default: cwd.',
          },
          stack: {
            type: 'string',
            description:
              'Folder of the app or service, relative to dir (from detect). Default: the first one with a target.',
          },
          to: { type: 'string', description: 'Target framework id from plan.' },
          agent: {
            type: 'string',
            description:
              'claude, cursor, codex, copilot or all (comma list). Default: the agents already in the project, else AGENTS.md.',
          },
          dryRun: { type: 'boolean', description: 'Only report what would be written.' },
          fromDiscovery: {
            type: 'string',
            description:
              'discovery.json you wrote with the stack playbooks (rewrite-anything/discovery@0), relative to dir or absolute: used instead of the detectors; its surface.routes become the request corpus. It must validate first.',
          },
        },
      },
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true },
      async handler(args) {
        const dir = path.resolve(args.dir ?? process.cwd());
        if (!fs.existsSync(dir)) return text(`Folder not found: ${dir}`, undefined, true);
        try {
          const { report: _r, ...rest } = initAuto({
            root: dir,
            stack: args.stack,
            to: args.to,
            agent: args.agent,
            dryRun: !!args.dryRun,
            fromDiscovery: args.fromDiscovery ? path.resolve(dir, args.fromDiscovery) : undefined,
          });
          return json(rest as unknown as Record<string, unknown>, !rest.stack);
        } catch (e) {
          return text((e as Error).message, undefined, true);
        }
      },
    },
    {
      name: 'playbook',
      title: 'Stack playbook',
      description:
        'The playbook for one framework: DISCOVER (where its run command, routes, auth and seed live, and how to write them into .rewrite-anything/discovery.json), LEAVING (what it does implicitly that a port must keep) or ARRIVING (how to build a port in it that the proof can start). Pass the frameworkId from detect. Read-only.',
      inputSchema: {
        type: 'object',
        required: ['stack'],
        properties: {
          stack: {
            type: 'string',
            description: 'frameworkId from detect (express, django, react-native-expo...).',
          },
          part: {
            type: 'string',
            enum: ['discover', 'leaving', 'arriving'],
            description: 'Default: discover.',
          },
        },
      },
      annotations: { readOnlyHint: true, idempotentHint: true },
      async handler(args) {
        const id = playbookFor(String(args.stack ?? ''));
        if (!id)
          return text(
            `No playbook for ${args.stack} yet (have: ${listPlaybooks().join(', ')}). Read the framework's own docs and fill discovery.json the same way.`,
            undefined,
            true,
          );
        const file = `${String(args.part ?? 'discover').toUpperCase()}.md` as PlaybookFile;
        const body = readPlaybook(id, file);
        return body ? text(body) : text(`stacks/${id}/${file} is missing`, undefined, true);
      },
    },
    {
      name: 'assess',
      title: 'Assess portability',
      description:
        'Zero-build portability card for a project folder: detected framework, size, risky native modules with target equivalents, rough effort range, and which packs cover the move. Read-only, takes seconds. Start here.',
      inputSchema: {
        type: 'object',
        properties: { dir: { type: 'string', description: 'Folder to assess (absolute). Default: cwd.' } },
      },
      annotations: { readOnlyHint: true, idempotentHint: true },
      async handler(args) {
        const dir = path.resolve(args.dir ?? process.cwd());
        if (!fs.existsSync(dir)) return text(`Folder not found: ${dir}`, undefined, true);
        return json(assess(dir) as unknown as Record<string, unknown>);
      },
    },
    {
      name: 'inventory',
      title: 'Inventory a React Native / Expo app',
      description:
        'Routes, deep links, native modules (with their SwiftUI/Compose equivalents) and a suggested port order for a React Native / Expo app. Read-only; writes nothing.',
      inputSchema: {
        type: 'object',
        properties: { dir: { type: 'string', description: 'App folder (absolute). Default: cwd.' } },
      },
      annotations: { readOnlyHint: true, idempotentHint: true },
      async handler(args) {
        const dir = path.resolve(args.dir ?? process.cwd());
        if (!fs.existsSync(dir)) return text(`Folder not found: ${dir}`, undefined, true);
        const picked = pickStack(dir, (s) => s.frameworkId === 'react-native-expo');
        if (!picked.dir)
          return text(
            `inventory reads React Native / Expo apps; detected here: ${describeFound(picked.found)}. Use the detect tool for the right next step.`,
            undefined,
            true,
          );
        return json(scanProject(picked.dir) as unknown as Record<string, unknown>);
      },
    },
    {
      name: 'parity_app',
      title: 'Parity check for app screens',
      description:
        'Builds the native screen, captures it and the original, and diffs them (pixel ink match, solid diff clusters, element frames). Needs the simulator or an Android device and a config. Slow (about a minute per screen): sends progress per screen and can be cancelled. Returns PASS/CLOSE/FAIL per screen with fix hints. A screen is done only when its status is pass; never edit thresholds, masks or flats to get there.',
      inputSchema: {
        type: 'object',
        properties: {
          cwd: cwdProp,
          config: configProp,
          screens: {
            type: 'array',
            items: { type: 'string' },
            description: 'Screen names from the config. Omit with all=true for every screen.',
          },
          all: { type: 'boolean', description: 'Check every screen in the config.' },
          noBuild: {
            type: 'boolean',
            description: 'Skip rebuilding the native app (use after the first screen when nothing changed).',
          },
          refresh: {
            type: 'boolean',
            description: "Recapture the original even if today's reference exists.",
          },
          frames: {
            type: 'string',
            enum: ['auto', 'always', 'never'],
            description: 'Element frames check. Default auto (on pixel pass).',
          },
        },
      },
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true },
      async handler(args, ctx) {
        const cwd = resolveCwd(args);
        const cfgArgs = args.config ? ['--config', args.config] : [];
        let names: string[] = args.screens ?? [];
        if (args.all) {
          const f = args.config ? path.resolve(cwd, args.config) : findConfig(cwd);
          if (!f) return text('No rewrite-anything.config.json found (pass `config`).', undefined, true);
          names = loadConfig(f).screens.map((x) => x.name);
        }
        if (!names.length)
          return text('Name at least one screen in `screens`, or pass all=true.', undefined, true);
        const results: Record<string, unknown>[] = [];
        let built = false;
        for (const [i, name] of names.entries()) {
          if (ctx.signal.aborted) break;
          ctx.progress(i, names.length, `parity ${name} (${i + 1}/${names.length})`);
          const a = ['parity', name, '--json', ...cfgArgs];
          if (args.noBuild || built) a.push('--no-build');
          if (args.refresh) a.push('--refresh');
          if (args.frames === 'always') a.push('--frames');
          if (args.frames === 'never') a.push('--no-frames');
          const r = await runCli(a, {
            cwd,
            signal: ctx.signal,
            onLine: (l) => ctx.progress(i + 0.5, names.length, `${name}: ${l.slice(0, 160)}`),
          });
          built = true;
          if (r.cancelled) return text(`Cancelled during ${name}.`, undefined, true);
          const recs = parseJson(r.stdout) as any[] | undefined;
          if (!recs || (r.code !== 0 && r.code !== 2)) {
            results.push({ screen: name, status: 'error', error: lastLines(r.stderr) || `exit ${r.code}` });
            continue;
          }
          for (const rec of recs)
            results.push({
              screen: rec.screen,
              status: rec.status,
              inkMatch: rec.pixel?.inkMatch,
              reasons: rec.reasons,
              offsets: (rec.offsets ?? []).slice(0, 3),
              frames: rec.frames,
              iteration: rec.iteration,
            });
        }
        ctx.progress(names.length, names.length, 'done');
        const pass = results.filter((r) => r.status === 'pass').length;
        return json({
          verdict: pass === results.length ? 'pass' : 'fail',
          pass,
          total: results.length,
          results,
          next:
            pass === results.length
              ? 'All requested screens PASS.'
              : 'Call report_summary for ordered fix hints, fix the native screen, then call parity_app again for it.',
        });
      },
    },
    {
      name: 'parity_api',
      title: 'Parity check for a backend rewrite',
      description:
        'Replays one request corpus against the OLD and the NEW backend and diffs responses, database state, side effects (mail, HTTP) and access rules. Needs both backends running and an api config. Returns findings sorted by severity with a fix hint each; a finding keeps its id until fixed. Never edit OLD. Slow: progress notifications, cancellable. Use plan=true to see what would run.',
      inputSchema: {
        type: 'object',
        properties: {
          cwd: cwdProp,
          config: configProp,
          failOn: {
            type: 'string',
            enum: ['high', 'medium', 'low', 'none'],
            description: 'Lowest severity that makes the run fail. Default low.',
          },
          noProbes: { type: 'boolean', description: 'Skip the generated probe requests.' },
          noiseRuns: {
            type: 'integer',
            description: 'Extra runs against OLD to measure noise. Default from config.',
          },
          plan: {
            type: 'boolean',
            description: 'Only print what would run (requests, probes, db, sinks); sends nothing.',
          },
          limit: { type: 'integer', description: 'Findings to return, highest severity first. Default 15.' },
        },
      },
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false },
      async handler(args, ctx) {
        const cwd = resolveCwd(args);
        const a = ['parity', 'api', '--json'];
        if (args.config) a.push('--config', args.config);
        if (args.failOn) a.push('--fail-on', args.failOn);
        if (args.noProbes) a.push('--no-probes');
        if (args.noiseRuns !== undefined) a.push('--noise-runs', String(args.noiseRuns));
        if (args.plan) a.push('--plan');
        ctx.progress(0, 1, 'starting api parity');
        let n = 0;
        const r = await runCli(a, {
          cwd,
          signal: ctx.signal,
          onLine: (l) => ctx.progress(0.1 + Math.min(0.8, ++n / 200), 1, l.slice(0, 160)),
        });
        if (r.cancelled) return text('Cancelled.', undefined, true);
        const out = parseJson(r.stdout) as Record<string, any> | undefined;
        if (!out || (r.code !== 0 && r.code !== 2))
          return text(`parity api failed (exit ${r.code}):\n${lastLines(r.stderr)}`, undefined, true);
        ctx.progress(1, 1, 'done');
        if (args.plan) return json(out);
        const wrote = /wrote (\S*findings\.json)/.exec(r.stderr);
        if (wrote) session.lastFindings = path.resolve(cwd, wrote[1]);
        const limit = args.limit ?? 15;
        const rank: Record<string, number> = { high: 0, medium: 1, low: 2 };
        const real = ((out.findings ?? []) as any[])
          .filter((f) => !f.noise && !f.cascade && !f.waiver)
          .sort((a, b) => (rank[a.severity] ?? 3) - (rank[b.severity] ?? 3));
        return json({
          verdict: out.verdict,
          totals: out.totals,
          noiseFloor: out.noiseFloor,
          findings: real.slice(0, limit).map((f) => ({
            id: f.id,
            severity: f.severity,
            area: f.area,
            summary: f.summary,
            fix: f.fixHint,
          })),
          omitted: Math.max(0, real.length - limit),
          next: out.howToLoop,
        });
      },
    },
    {
      name: 'report_summary',
      title: 'Compact findings of the latest report',
      description:
        'Compact list of what is still wrong, highest severity first, each with a fix hint. Reads the latest app run records or API findings.json of the project (or a given parity-report.v0.json / findings.json). Cheap and read-only: call it after every parity run instead of reading the HTML board.',
      inputSchema: {
        type: 'object',
        properties: {
          cwd: cwdProp,
          config: configProp,
          report: {
            type: 'string',
            description: 'A specific parity-report.v0.json or API findings.json (relative to cwd).',
          },
          limit: { type: 'integer', description: 'Findings to return. Default 15.' },
        },
      },
      annotations: { readOnlyHint: true, idempotentHint: true },
      async handler(args) {
        try {
          const last = session.lastFindings;
          const report = args.report ?? (!args.config && last && fs.existsSync(last) ? last : undefined);
          return json(
            summarize(resolveCwd(args), {
              report,
              config: args.config,
              limit: args.limit,
            }) as unknown as Record<string, unknown>,
          );
        } catch (e) {
          return text(e instanceof Error ? e.message : String(e), undefined, true);
        }
      },
    },
    {
      name: 'pack_list',
      title: 'List migration packs',
      description:
        'Every pack (a migration pair with its method, mappings and checklists): id, title, mode, status (experimental, verified, stable), from and to. Use pack_show for the details.',
      inputSchema: { type: 'object', properties: { mode: { type: 'string', enum: ['app', 'api', 'lib'] } } },
      annotations: { readOnlyHint: true, idempotentHint: true },
      async handler(args) {
        const packs = listPacks().filter((p) => !args.mode || p.mode === args.mode);
        return json({ packs });
      },
    },
    {
      name: 'pack_show',
      title: 'Show a pack: mapping and checklist',
      description:
        'The method for one migration pair: SKILL.md (the loop and guardrails), mappings (layout and API equivalents with evidence), checklists (per-screen, thresholds, done-when) and the commands. Narrow with `sections` to save tokens.',
      inputSchema: {
        type: 'object',
        properties: {
          id: { type: 'string', description: 'Pack id from pack_list, e.g. expo-to-swiftui.' },
          sections: {
            type: 'array',
            items: { type: 'string' },
            description: 'Any of: manifest, skill, mappings, checklists. Default all.',
          },
        },
        required: ['id'],
      },
      annotations: { readOnlyHint: true, idempotentHint: true },
      async handler(args) {
        try {
          return json(showPack(args.id, args.sections) as unknown as Record<string, unknown>);
        } catch (e) {
          return text(e instanceof Error ? e.message : String(e), undefined, true);
        }
      },
    },
    {
      name: 'waivers_audit',
      title: 'Audit waivers, masks and offsets',
      description:
        'Lists every waiver, mask, calibrated offset and tolerance the proof relies on and flags any without a real justification. Run before claiming a port is done: a pass that leans on unjustified waivers is not a pass.',
      inputSchema: {
        type: 'object',
        properties: {
          cwd: cwdProp,
          config: configProp,
          report: {
            type: 'string',
            description:
              'Parity report to cross-check (default parity/parity-report.v0.json next to the config).',
          },
          strict: { type: 'boolean' },
        },
      },
      annotations: { readOnlyHint: true, idempotentHint: true },
      async handler(args, ctx) {
        const a = ['waivers', 'audit', '--json'];
        if (args.config) a.push('--config', args.config);
        if (args.report) a.push('--report', args.report);
        if (args.strict) a.push('--strict');
        const r = await runCli(a, { cwd: resolveCwd(args), signal: ctx.signal, timeoutMs: 60_000 });
        const out = parseJson(r.stdout) as Record<string, unknown> | undefined;
        if (!out)
          return text(`waivers audit failed (exit ${r.code}):\n${lastLines(r.stderr)}`, undefined, true);
        return json(out);
      },
    },
  ];
}

export function buildResources(cwd: string): ResourceDef[] {
  return [
    {
      uri: 'rwa://report/latest',
      name: 'Latest report summary',
      description: 'Compact findings of the newest parity run in the server folder, highest severity first.',
      mimeType: 'application/json',
      read: () => {
        try {
          return JSON.stringify(summarize(cwd, {}), null, 2);
        } catch (e) {
          return JSON.stringify({ error: e instanceof Error ? e.message : String(e) });
        }
      },
    },
    {
      name: 'PACKS catalog',
      uri: 'rwa://packs',
      description: 'The pack catalog: every migration pair, its status and where its files are.',
      mimeType: 'application/json',
      read: () => JSON.stringify({ packs: listPacks() }, null, 2),
    },
    ...listPlaybooks().flatMap((id) =>
      PLAYBOOK_FILES.map((f) => ({
        uri: `rwa://stacks/${id}/${f}`,
        name: `${id} ${f.replace('.md', '').toLowerCase()} playbook`,
        description:
          f === 'DISCOVER.md'
            ? `Where a ${id} project keeps its run command, routes, auth and seed; how to fill discovery.json.`
            : f === 'LEAVING.md'
              ? `What ${id} does implicitly that a port away from it must keep.`
              : `How to build a port in ${id} that the proof can start and reset.`,
        mimeType: 'text/markdown',
        read: () => readPlaybook(id, f) ?? '',
      })),
    ),
  ];
}

export type { ToolContext };

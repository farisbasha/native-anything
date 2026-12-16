import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { detectStacks } from '../core/detect/engine.js';
import { sh } from '../core/detect/lib.js';
import { buildPlan, type PlanMode, type PlanTarget } from '../core/detect/plan.js';
import { schemaFacts } from '../core/detect/tables.js';
import type { DetectReport, Stack } from '../core/detect/types.js';
import { type DiscoveryExtras, discoveryCorpus, discoveryReport } from '../core/discover/report.js';
import { discoverRoutes, discoveryToOpenApi, ROUTE_READERS } from '../core/frameworks/index.js';
import { packDir } from '../mcp/packs.js';
import { scanProject, starterConfig } from '../modes/app/profiles/rn-expo/inventory/scan.js';
import type { Action } from './files.js';
import { AGENTS, type Agent, initAgents, parseAgents } from './init.js';

/** File `rwa init --auto` writes. The old config name is still read by rwa, never written. */
export const AUTO_CONFIG = 'rewrite-anything.config.json';
export const AUTO_FLOW = 'rewrite-anything.flow.json';
export const OUT_DIR = '.rewrite-anything';
const GENERATED = '_generated';

export interface Guess {
  what: string;
  value: string;
  /** 0..1, or undefined for a plain default. */
  confidence?: number;
  from: string;
}

export interface AutoOptions {
  /** Project root (where the config is written). */
  root: string;
  /** Folder of the stack to set up, relative to root (default: the first stack with a target). */
  stack?: string;
  /** Target framework id (default: the first target of the plan). */
  to?: string;
  /** `claude,cursor,...`; default: the agents whose files already exist, else codex (AGENTS.md). */
  agent?: string;
  cli?: string;
  dryRun?: boolean;
  force?: boolean;
  /** `discovery.json` the agent wrote (`rewrite-anything/discovery@0`): used instead of the detectors. */
  fromDiscovery?: string;
}

export interface AutoResult {
  stack?: { dir: string; framework: string; confidence: number };
  target?: PlanTarget;
  mode?: PlanMode;
  agents: Agent[];
  actions: Action[];
  guesses: Guess[];
  hints: string[];
  report: DetectReport;
}

const hashOf = (o: unknown) => createHash('sha256').update(JSON.stringify(o)).digest('hex').slice(0, 16);

/** Which stack and mode a part of the generated config is for (a monorepo can hold an app part and an api part). */
export interface ConfigPart {
  stack: string;
  mode: PlanMode;
}

/** Folds a new part into an existing generated config: the api part lives under `api`, the app part at the top. */
function mergePart(have: Record<string, unknown>, body: Record<string, unknown>, mode: PlanMode) {
  if (mode === 'api')
    return { ...have, title: have.title ?? body.title, outDir: have.outDir ?? body.outDir, api: body.api };
  if (mode === 'app') return { ...have, ...body, ...(have.api ? { api: have.api } : {}) };
  return { ...body, ...have };
}

/**
 * Writes a JSON file that `rwa init --auto` owns until the user edits it: the content carries a hash of itself under
 * `_generated`; a later run refreshes the file only while the hash still matches (or with --force). With `part`, the
 * parts written for other stacks of a monorepo are kept; two stacks of the same mode in one file are refused.
 */
export function writeGenerated(
  root: string,
  rel: string,
  body: Record<string, unknown>,
  o: { dryRun?: boolean; force?: boolean },
  part?: ConfigPart,
): Action {
  const file = path.join(root, rel);
  let content = body;
  let parts: ConfigPart[] = part ? [part] : [];
  let mine = false;
  const exists = fs.existsSync(file);
  if (exists) {
    try {
      const j = JSON.parse(fs.readFileSync(file, 'utf8')) as Record<string, unknown>;
      const { [GENERATED]: g, ...rest } = j;
      const gen = (g ?? {}) as { hash?: string; parts?: ConfigPart[] };
      mine = !!g && typeof g === 'object' && gen.hash === hashOf(rest);
      if (mine && part) {
        const others = (gen.parts ?? []).filter((x) => x.stack !== part.stack);
        const clash = others.find((x) => x.mode === part.mode);
        if (clash && !o.force)
          return {
            file: rel,
            kind: 'skipped',
            note: `already set up for ${clash.stack} (${clash.mode}): use --dir <another folder> or --force`,
          };
        if (!clash) {
          content = mergePart(rest, body, part.mode);
          parts = [...others, part];
        }
      }
    } catch {
      /* not JSON: not ours */
    }
  }
  const stamped = {
    [GENERATED]: {
      by: 'rwa init --auto',
      hash: hashOf(content),
      ...(parts.length ? { parts: [...parts].sort((a, b) => a.stack.localeCompare(b.stack)) } : {}),
      note: 'Refreshed by rwa init --auto while this hash matches the content. Edit freely: once edited, it is kept.',
    },
    ...content,
  };
  const text = `${JSON.stringify(stamped, null, 2)}\n`;
  const write = () => {
    if (!o.dryRun) {
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, text);
    }
  };
  if (!exists) {
    write();
    return { file: rel, kind: 'created' };
  }
  if (fs.readFileSync(file, 'utf8') === text) return { file: rel, kind: 'unchanged' };
  if (mine || o.force) {
    write();
    return { file: rel, kind: 'updated' };
  }
  return { file: rel, kind: 'skipped', note: 'edited by you: kept (use --force to replace it)' };
}

/** Agents whose files already exist in the project. */
export function detectAgents(root: string): Agent[] {
  const has = (f: string) => fs.existsSync(path.join(root, f));
  const found = new Set<Agent>();
  if (has('CLAUDE.md') || has('.claude') || has('.mcp.json')) found.add('claude');
  if (has('.cursor') || has('.cursorrules')) found.add('cursor');
  if (has('AGENTS.md') || has('.codex')) found.add('codex');
  if (has('.github/copilot-instructions.md') || has('.vscode/mcp.json')) found.add('copilot');
  return AGENTS.filter((a) => found.has(a));
}

const rel = (s: Stack, f: string) => path.posix.join(s.dir, f);
const inDir = (s: Stack, cmd: string) => (s.dir === '.' ? cmd : `cd ${sh(s.dir)} && ${cmd}`);

/** A start command that returns: the server runs in the background, its pid and log go to .rewrite-anything/. */
function background(s: Stack, run: string, side: 'old' | 'new'): { start: string; stop: string } {
  const log = `${OUT_DIR}/${side}.log`;
  const pid = `${OUT_DIR}/${side}.pid`;
  return {
    // `;` not `&&`: only the server goes to the background, with every stream redirected, so the line returns.
    start: `mkdir -p ${OUT_DIR}; (${inDir(s, run)}) < /dev/null > ${log} 2>&1 & echo $! > ${pid}`,
    // Kills the whole tree under the saved pid (npm -> node, artisan -> php...), then forgets it;
    // then waits up to 5 s for each to be gone, so the port is free when stop returns.
    stop:
      `test -f ${pid} && { kt() { for c in $(pgrep -P "$1"); do kt "$c"; done; echo "$1"; kill "$1" 2>/dev/null; }; ` +
      `for p in $(kt "$(cat ${pid})"); do i=0; while kill -0 "$p" 2>/dev/null && [ $i -lt 50 ]; do sleep 0.1; i=$((i+1)); done; done; ` +
      `rm -f ${pid}; } || true`,
  };
}

function dbConnection(engine: string, side: 'OLD' | 'NEW'): Record<string, unknown> | undefined {
  // Environment variables only: a connection string never lands in the file. `:-` keeps the config loadable before
  // they are set (the database check then fails with the client's own error).
  if (engine === 'postgres') return { kind: 'postgres', args: `\${RWA_${side}_DATABASE_URL:-}` };
  if (engine === 'mysql') return { kind: 'mysql', args: `\${RWA_${side}_MYSQL_ARGS:-}` };
  if (engine === 'sqlite') return { kind: 'sqlite', path: `\${RWA_${side}_SQLITE_PATH:-database.sqlite}` };
  return undefined;
}

function apiConfig(
  root: string,
  s: Stack,
  t: PlanTarget,
  guesses: Guess[],
  hints: string[],
  dx?: DiscoveryExtras,
): Record<string, unknown> {
  const x = dx?.stack;
  const port = s.ports[0] ?? 8000;
  const newPort = port + 1;
  const old: Record<string, unknown> = { name: s.frameworkId, baseUrl: `http://127.0.0.1:${port}` };
  guesses.push({
    what: 'OLD base URL',
    value: String(old.baseUrl),
    confidence: s.ports.length ? 0.6 : 0.4,
    from: x
      ? 'discovery.json (agent)'
      : s.ports.length
        ? 'port found in the project, or the framework default'
        : 'no port found: 8000',
  });
  if (s.commands.run) {
    Object.assign(old, background(s, s.commands.run, 'old'));
    guesses.push({
      what: 'OLD start',
      value: s.commands.run,
      confidence: x ? 0.9 : 0.6,
      from: x
        ? 'discovery.json (agent; runs in the background)'
        : 'package scripts / framework default (runs in the background)',
    });
  } else
    hints.push(
      'No run command was found: set api.old.start (it must return; start the server in the background).',
    );
  const facts = schemaFacts(root, s);
  const reset = s.commands.reset ?? x?.seed?.command ?? facts.seed;
  if (reset) {
    old.reset = inDir(s, reset);
    guesses.push({
      what: 'OLD reset',
      value: reset,
      confidence: 0.6,
      from: x ? 'discovery.json (agent)' : s.commands.reset ? 'framework reset command' : 'seeder found',
    });
    hints.push(
      `api.old.reset (${reset}) ERASES the database the project's own settings point at: run the proof only against a disposable copy.`,
    );
  } else hints.push('No reset command found: set api.old.reset so every run starts from the same data.');
  const ready = x?.readyPath ?? '/';
  old.ready = { path: ready, timeoutMs: 120000 };
  const corpus: Record<string, unknown>[] = [];
  const oa = s.routes.source === 'openapi' ? s.routes.files[0] : undefined;
  let routesFile: { rel: string; body: Record<string, unknown> } | undefined;
  let vars: Record<string, string> | undefined;
  if (x?.surface?.routes?.length) {
    const c = discoveryCorpus(x);
    corpus.push({ kind: 'requests', requests: c.requests });
    vars = c.vars;
    guesses.push({
      what: 'corpus',
      value: `${c.requests.length} request(s) from ${x.surface.routes.length} discovered route(s)${Object.keys(c.vars).length ? `, ${Object.keys(c.vars).length} sample variable(s) in chain.vars` : ''}`,
      confidence: 0.85,
      from: 'discovery.json surface.routes (agent, quotes checked)',
    });
    for (const k of c.skipped) hints.push(`corpus: ${k}`);
  } else if (oa) {
    corpus.push({ kind: 'openapi', path: rel(s, oa) });
    guesses.push({ what: 'corpus', value: rel(s, oa), confidence: 0.9, from: 'OpenAPI file in the project' });
  } else if (s.frameworkId === 'nextjs') {
    const d = discoverRoutes(path.join(root, s.dir), 'nextjs');
    if (d && d.apiRoutes.length) {
      routesFile = {
        rel: `${OUT_DIR}/openapi.from-routes.json`,
        body: discoveryToOpenApi(d, s.framework) as Record<string, unknown>,
      };
      corpus.push({ kind: 'openapi', path: routesFile.rel });
      guesses.push({
        what: 'corpus',
        value: `${d.apiRoutes.length} API route file(s) -> ${routesFile.rel}`,
        confidence: 0.8,
        from: 'rwa routes (Next.js)',
      });
    }
  }
  if (!corpus.length) {
    corpus.push({ kind: 'requests', requests: [{ id: 'smoke/root', method: 'GET', path: '/' }] });
    hints.push(
      `No OpenAPI file or readable routes: the corpus is one smoke request. Add requests (or an OpenAPI, Postman or Bruno source) for the routes in ${s.routes.files.slice(0, 3).join(', ') || 'the project'}.`,
    );
  }
  const cfg: Record<string, unknown> = {
    title: `${s.framework} to ${t.label}`,
    outDir: `${OUT_DIR}/api`,
    old,
    new: { name: t.to, baseUrl: `http://127.0.0.1:${newPort}`, ready: { path: ready, timeoutMs: 120000 } },
    corpus,
    ...(vars && Object.keys(vars).length ? { chain: { vars } } : {}),
  };
  if (x?.env?.length)
    hints.push(
      `The original needs these environment variables to start: ${x.env.join(', ')} (set them; never in the config).`,
    );
  if (x?.auth?.login)
    hints.push(
      `Auth (${x.auth.kind}${x.auth.library ? `, ${x.auth.library}` : ''}): the corpus signs in first with ${x.auth.login.method} ${x.auth.login.path} and captures {{token}}${x.auth.login.tokenFrom ? ` from ${x.auth.login.tokenFrom}` : ''}; put demo credentials from the seed in chain.vars.`,
    );
  for (const u of dx?.unknowns ?? []) hints.push(`unknown (from the agent): ${u}`);
  hints.push(
    `Set api.new.start/stop/reset for the ${t.label} port (it listens on ${newPort} in this config).`,
  );
  const engine = s.database?.engines.find((e) => dbConnection(e, 'OLD'));
  if (engine && facts.tables.length) {
    const tables = Object.fromEntries(facts.tables.map((n) => [n, `SELECT * FROM ${n} ORDER BY 1`]));
    cfg.db = {
      logical: Object.fromEntries(facts.tables.map((n) => [n, { key: ['id'] }])),
      old: { connection: dbConnection(engine, 'OLD'), tables },
      new: { connection: dbConnection(engine, 'NEW'), tables },
    };
    guesses.push({
      what: 'database',
      value: `${engine}, ${facts.tables.length} table(s): ${facts.tables.slice(0, 6).join(', ')}${facts.tables.length > 6 ? '...' : ''}`,
      confidence: 0.6,
      from: facts.evidence
        .map((e) => e.file)
        .slice(0, 3)
        .join(', '),
    });
    hints.push(
      `Database: export RWA_OLD_${engine === 'mysql' ? 'MYSQL_ARGS' : engine === 'sqlite' ? 'SQLITE_PATH' : 'DATABASE_URL'} and RWA_NEW_... ; replace each key ["id"] with the natural key (never a surrogate id).`,
    );
  } else if (s.database?.engines.length)
    hints.push(
      `Database ${s.database.engines.join('+')} found but no tables could be read: add api.db by hand (docs/api-mode.md).`,
    );
  (cfg as { _routesFile?: unknown })._routesFile = routesFile;
  return cfg;
}

function webFlow(root: string, s: Stack, guesses: Guess[]): Record<string, unknown> {
  const states: Record<string, unknown>[] = [{ name: 'home' }];
  if (s.routes.source === 'rwa-routes') {
    const d = discoverRoutes(path.join(root, s.dir), ROUTE_READERS[s.frameworkId]);
    const names = new Set(['home']);
    for (const p of d?.pages ?? []) {
      if (p.route === '/' || p.special || p.params.length || states.length >= 12) continue;
      const base =
        p.route
          .replace(/^\//, '')
          .replace(/[^a-z0-9]+/gi, '-')
          .replace(/^-+|-+$/g, '')
          .toLowerCase() || 'page';
      let name = base;
      for (let i = 2; names.has(name); i++) name = `${base}-${i}`;
      names.add(name);
      states.push({ name, actions: [{ goto: p.route }] });
    }
    guesses.push({
      what: 'flow states',
      value: `${states.length} (static routes)`,
      confidence: 0.7,
      from: 'rwa routes',
    });
  } else
    guesses.push({ what: 'flow states', value: 'home only', from: 'no route reader for this framework yet' });
  return { start: '/', states };
}

/** `rwa init --auto`: detect, pick a stack and a target, write the starter config and the agent files. */
export function initAuto(o: AutoOptions): AutoResult {
  const root = path.resolve(o.root);
  if (!fs.existsSync(root) || !fs.statSync(root).isDirectory()) throw new Error(`not a folder: ${root}`);
  const agent = o.fromDiscovery ? discoveryReport(root, path.resolve(o.fromDiscovery)) : undefined;
  const report = agent?.report ?? detectStacks(root);
  const plan = buildPlan(report, { to: o.to });
  const want = o.stack ? path.posix.normalize(o.stack.replace(/\\/g, '/').replace(/\/+$/, '')) : undefined;
  const idx = want
    ? report.stacks.findIndex((s) => s.dir === want)
    : plan.stacks.findIndex((p) => p.targets.length && (!o.to || p.targets.some((t) => t.to === o.to)));
  const guesses: Guess[] = [];
  const hints: string[] = [];
  const actions: Action[] = [];
  const s = idx >= 0 ? report.stacks[idx] : undefined;
  if (want && !s)
    throw new Error(
      `no project in ${want} (found: ${report.stacks.map((x) => x.dir).join(', ') || 'none'}); run rwa detect first`,
    );
  const p = idx >= 0 ? plan.stacks[idx] : undefined;
  const t = p ? (o.to ? p.targets.find((x) => x.to === o.to) : p.targets[0]) : undefined;
  if (s && o.to && !t)
    throw new Error(
      `--to ${o.to} is not a target for ${s.framework} (targets: ${p?.targets.map((x) => x.to).join(', ') || 'none'})`,
    );

  if (s) {
    guesses.push({
      what: 'project',
      value: `${s.dir} (${s.framework}${s.version ? ` ${s.version}` : ''}, ${s.kind})`,
      confidence: s.confidence,
      from: s.evidence
        .map((e) => e.file)
        .slice(0, 2)
        .join(', '),
    });
  } else
    hints.push(
      'No app or backend found: wrote only the agent files. Run rwa detect to see what was looked at.',
    );

  if (s && t) {
    guesses.push({
      what: 'target',
      value: `${t.label} [${t.mode}]${t.pack ? `, pack ${t.pack.id} (${t.pack.status})` : ', no pack yet'}`,
      confidence: o.to ? 1 : 0.5,
      from: o.to ? '--to' : 'first target of the plan (pass --to to choose)',
    });
    let body: Record<string, unknown> | undefined;
    if (t.mode === 'api') {
      const api = apiConfig(root, s, t, guesses, hints, agent?.extras.get(s.dir));
      const routesFile = (api as { _routesFile?: { rel: string; body: Record<string, unknown> } })
        ._routesFile;
      delete (api as { _routesFile?: unknown })._routesFile;
      if (routesFile) actions.push(writeGenerated(root, routesFile.rel, routesFile.body, o));
      body = { title: api.title, outDir: OUT_DIR, api };
    } else if (t.mode === 'app' && t.autoConfig) {
      const abs = path.join(root, s.dir);
      const inv = scanProject(abs);
      const starter = starterConfig(inv, abs, root);
      body = {
        title: `${inv.name}: ${s.framework} to ${t.label}`,
        platform: t.to === 'jetpack-compose' ? 'android' : 'ios',
        ...starter,
        ...(t.to === 'jetpack-compose' ? { device: '' } : {}),
        outDir: OUT_DIR,
      };
      guesses.push({
        what: 'screens',
        value: `${(starter.screens as unknown[]).length} from the router`,
        confidence: 0.8,
        from: 'rwa inventory',
      });
      if (!inv.bundleId)
        hints.push('Set original.bundleId (no iOS bundle id in app.json / the Xcode project).');
      hints.push('Set original.app to the built Release app and native.app / native.build for the port.');
    } else if (t.mode === 'web') {
      actions.push(writeGenerated(root, AUTO_FLOW, webFlow(root, s, guesses), o));
      body = { title: `${s.framework} to ${t.label}`, outDir: OUT_DIR };
      hints.push(
        `Serve the original (${s.commands.run ?? 'its dev server'}) and the port, then run the web capture commands below.`,
      );
    } else hints.push(...(p?.notes ?? []));
    if (body) actions.unshift(writeGenerated(root, AUTO_CONFIG, body, o, { stack: s.dir, mode: t.mode }));
  }

  const explicit = o.agent ? parseAgents(o.agent) : undefined;
  const found = detectAgents(root);
  const agents: Agent[] = explicit ?? (found.length ? found : ['codex']);
  if (!explicit && !found.length)
    hints.push(
      'No agent files found: wrote AGENTS.md (read by most agents). Pass --agent claude|cursor|copilot|all for more.',
    );
  const packs = t?.pack && packDir(t.pack.id) ? [t.pack.id] : [];
  const a = initAgents({ dir: root, agents, packs, cli: o.cli, dryRun: o.dryRun, force: o.force });
  actions.push(...a.actions);
  hints.push(...a.hints);
  if (s && p) hints.push(...p.next.slice(1).map((c) => `next: ${c}`));
  return {
    ...(s ? { stack: { dir: s.dir, framework: s.framework, confidence: s.confidence } } : {}),
    ...(t ? { target: t, mode: t.mode } : {}),
    agents,
    actions,
    guesses,
    hints,
    report,
  };
}

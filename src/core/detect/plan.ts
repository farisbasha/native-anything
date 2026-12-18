import { loadPackIndex, type PackIndexEntry } from '../packs/catalog.js';
import { sh } from './lib.js';
import type { DetectReport, Stack } from './types.js';

/**
 * From a detection to what can be done with it: the rewrite targets for each stack, the packs that cover them (with
 * their status from the proof ledger), the proof mode (app, api, web) and the exact next commands. Read-only.
 */
export type PlanMode = 'app' | 'api' | 'web';

export interface PlanTarget {
  /** Target framework id (`swiftui`, `fastify`, `react`...). */
  to: string;
  label: string;
  mode: PlanMode;
  pack?: { id: string; title: string; status: string; shipped: boolean };
  /** True when the pack is verified or stable in the proof ledger. */
  proven: boolean;
  /** Can `rwa init --auto` write a working starter config for this pair? */
  autoConfig: boolean;
}

export interface StackPlan {
  dir: string;
  framework: string;
  frameworkId: string;
  kind: Stack['kind'];
  targets: PlanTarget[];
  /** Exact commands, in order, for the first target (or the one asked for). */
  next: string[];
  notes: string[];
}

export interface DetectPlan {
  stacks: StackPlan[];
  next: string[];
}

/** Detector framework ids -> the `from.framework` ids packs may use for the same stack. */
export const PACK_ALIASES: Record<string, string[]> = {
  'react-native-expo': ['react-native-expo', 'expo', 'react-native'],
  nextjs: ['nextjs', 'next'],
  'react-web': ['react-web', 'react', 'react-vite'],
  vue: ['vue'],
  nuxt: ['nuxt'],
  angular: ['angular'],
  sveltekit: ['sveltekit', 'svelte'],
  svelte: ['svelte'],
  spring: ['spring', 'spring-boot'],
  'jetpack-compose': ['jetpack-compose', 'compose'],
  'android-views': ['android-views', 'android'],
};

/** Extra pack sources unlocked by a feature (a Next.js app with API routes is also a `nextjs-api` backend). */
// A detector feature that names a source a pack starts from: a Next.js app with API routes, a React app built with react-scripts.
const FEATURE_ALIASES: Record<string, string> = { 'api-routes': 'nextjs-api', 'create-react-app': 'cra' };

const LABELS: Record<string, string> = {
  swiftui: 'SwiftUI (iOS)',
  'jetpack-compose': 'Jetpack Compose (Android)',
  expo: 'Expo (React Native)',
  react: 'React (web)',
  express: 'Express',
  fastify: 'Fastify',
  hono: 'Hono',
  nestjs: 'NestJS',
  fastapi: 'FastAPI',
};

const WEB = new Set(['react', 'react-web', 'vue', 'angular', 'svelte', 'sveltekit', 'nextjs', 'nuxt']);
const MOBILE = new Set(['swiftui', 'jetpack-compose', 'expo', 'uikit', 'flutter']);

/** Targets offered when no pack covers the pair yet (the proof still runs; the method is yours). */
function genericTargets(s: Stack): string[] {
  if (s.kind === 'mobile-app') {
    if (s.frameworkId === 'android-views') return ['jetpack-compose'];
    if (s.frameworkId === 'uikit') return ['swiftui'];
    if (s.frameworkId === 'swiftui' || s.frameworkId === 'jetpack-compose') return [];
    return ['swiftui', 'jetpack-compose'];
  }
  if (s.kind === 'web-app') return s.frameworkId === 'react-web' ? ['expo'] : ['react', 'expo'];
  if (s.kind === 'backend') return ['express', 'fastify', 'hono', 'nestjs', 'fastapi'];
  return [];
}

export function packSources(s: Stack): string[] {
  return [
    ...(PACK_ALIASES[s.frameworkId] ?? [s.frameworkId]),
    ...s.features.map((f) => FEATURE_ALIASES[f]).filter((x): x is string => !!x),
  ];
}

const norm = (to: string) => (to === 'react-web' ? 'react' : to);

function modeOf(s: Stack, to: string, packMode?: string): PlanMode {
  // A web original is always captured in the browser (rwa web), whether the port is a web app or an Expo app.
  if (s.kind === 'web-app' && (WEB.has(to) || to === 'expo')) return 'web';
  if (packMode === 'api' || (s.kind === 'backend' && !MOBILE.has(to))) return 'api';
  return 'app';
}

/** Whether `rwa init --auto` can write a starter config that loads for this source and mode. */
export function autoConfigFor(s: Stack, mode: PlanMode): boolean {
  if (mode === 'api') return true;
  if (mode === 'web') return true;
  return s.frameworkId === 'react-native-expo';
}

function targetsFor(s: Stack, packs: PackIndexEntry[]): PlanTarget[] {
  if (s.kind === 'library' || s.kind === 'monorepo-part') return [];
  const sources = new Set(packSources(s));
  const out: PlanTarget[] = [];
  const seen = new Set<string>();
  const pref = genericTargets(s);
  const rank = (to: string) => (pref.includes(norm(to)) ? pref.indexOf(norm(to)) : pref.length);
  const matched = packs
    .filter((p) => sources.has(p.from.framework))
    .sort(
      (a, b) =>
        Number(b.status === 'verified' || b.status === 'stable') -
          Number(a.status === 'verified' || a.status === 'stable') ||
        Number(b.shipped) - Number(a.shipped) ||
        rank(a.to.framework) - rank(b.to.framework) ||
        a.id.localeCompare(b.id),
    );
  for (const p of matched) {
    const to = norm(p.to.framework);
    const mode = p.from.framework === 'nextjs-api' ? 'api' : modeOf(s, to, p.mode);
    const key = `${to}:${mode}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({
      to,
      label: LABELS[to] ?? to,
      mode,
      pack: { id: p.id, title: p.title, status: p.status, shipped: p.shipped },
      proven: p.status === 'verified' || p.status === 'stable',
      autoConfig: autoConfigFor(s, mode),
    });
  }
  for (const to of genericTargets(s)) {
    if (to === s.frameworkId || to === norm(s.frameworkId)) continue;
    const mode = modeOf(s, to);
    if (seen.has(`${to}:${mode}`)) continue;
    seen.add(`${to}:${mode}`);
    out.push({ to, label: LABELS[to] ?? to, mode, proven: false, autoConfig: autoConfigFor(s, mode) });
  }
  return out;
}

const at = (dir: string) => (dir === '.' ? '' : ` ${sh(dir)}`);

/**
 * The exact commands for one stack and target, in order. `root` is the scanned folder as the user should `cd` to it
 * (relative to their current folder); every later command runs from there.
 */
export function nextCommands(s: Stack, t: PlanTarget | undefined, root = '.'): string[] {
  if (!t) return [];
  const cmds = [
    ...(root && root !== '.' ? [`cd ${sh(root)}`] : []),
    `rwa init --auto${at(s.dir)} --to ${t.to}`,
  ];
  if (t.pack)
    cmds.push(
      `# read the pack first: MCP tool pack_show ${t.pack.id} (or packs/${t.pack.id}/SKILL.md in a checkout)`,
    );
  if (t.mode === 'app') {
    cmds.push('rwa doctor');
    if (s.frameworkId === 'react-native-expo')
      cmds.push(`rwa inventory${at(s.dir) || ' .'} --out .rewrite-anything`);
    cmds.push('rwa prove <screen>   (one screen at a time; rwa prove --all when every screen is ported)');
  } else if (t.mode === 'api') {
    cmds.push('rwa prove api --plan', 'rwa prove api');
  } else if (MOBILE.has(t.to)) {
    cmds.push(
      'rwa web capture <original url> --flow rewrite-anything.flow.json --out captures/original',
      '# capture the port on a phone, same flow (docs/web-to-expo.md)',
      'rwa web compare captures/original captures/port',
    );
  } else {
    cmds.push(
      'rwa web capture <original url> --flow rewrite-anything.flow.json --out captures/original',
      'rwa web capture <port url> --flow rewrite-anything.flow.json --out captures/port',
      'rwa web compare captures/original captures/port --pixel',
    );
  }
  return cmds;
}

export function buildPlan(
  r: DetectReport,
  o: { to?: string; packs?: PackIndexEntry[]; root?: string } = {},
): DetectPlan {
  const packs = o.packs ?? loadPackIndex();
  const stacks: StackPlan[] = r.stacks.map((s) => {
    const targets = targetsFor(s, packs);
    const chosen = o.to ? targets.find((t) => t.to === norm(o.to as string)) : targets[0];
    const notes: string[] = [];
    if (s.kind === 'library' || s.kind === 'monorepo-part')
      notes.push('a library is not rewritten on its own: rewrite the app or service that uses it');
    else if (!targets.some((t) => t.pack))
      notes.push(`no pack starts from ${s.framework} yet: the proof runs, the method is yours`);
    if (o.to && !chosen)
      notes.push(
        `--to ${o.to} is not a target for ${s.framework} (targets: ${targets.map((t) => t.to).join(', ') || 'none'})`,
      );
    if (chosen && !chosen.autoConfig)
      notes.push(
        `no rwa profile reads ${s.framework} screens yet: the app-mode config lists screens by hand`,
      );
    return {
      dir: s.dir,
      framework: s.framework,
      frameworkId: s.frameworkId,
      kind: s.kind,
      targets,
      next: nextCommands(s, chosen, o.root),
      notes,
    };
  });
  const actionable = stacks.filter((s) => s.targets.length);
  const next = actionable.length
    ? actionable.length > 1
      ? [
          `${actionable.length} projects can be rewritten: pick one and run its first command (rwa init --auto <dir> --to <target>)`,
        ]
      : actionable[0].next.slice(0, o.root && o.root !== '.' ? 2 : 1)
    : ['nothing to rewrite here: point rwa detect at an app or a backend'];
  return { stacks, next };
}

/** Human-readable plan, appended to `rwa detect`. */
export function renderPlan(p: DetectPlan): string {
  const out: string[] = ['Plan'];
  for (const s of p.stacks) {
    if (!s.targets.length && !s.notes.length) continue;
    out.push(`  ${s.dir === '.' ? '(root)' : s.dir} (${s.framework})`);
    for (const t of s.targets.slice(0, 6))
      out.push(
        `    -> ${t.label} [${t.mode}]${t.pack ? `  pack ${t.pack.id} (${t.pack.status})` : '  no pack yet'}${t.autoConfig ? '' : '  (config by hand)'}`,
      );
    for (const n of s.notes) out.push(`    note: ${n}`);
    if (s.next.length) {
      out.push('    next:');
      for (const c of s.next) out.push(`      ${c}`);
    }
  }
  out.push('', ...p.next.map((n) => `Next: ${n}`));
  return `${out.join('\n')}\n`;
}

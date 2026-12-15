import fs from 'node:fs';
import path from 'node:path';

import { scanFlutter } from '../../modes/app/profiles/flutter/inventory/scan.js';
import { scanProject } from '../../modes/app/profiles/rn-expo/inventory/scan.js';
import { loadPackIndex, type PackIndexEntry, REPO_URL } from '../packs/catalog.js';
import { detectProject, readJson, readText, SKIP_DIRS, type SourceKind } from './detect.js';

const REQUEST_URL = REPO_URL.replace('https://', '') + '/issues/new/choose';
export const ASSESS_SCHEMA = 'rewrite-anything/assess@0';

export interface Risk {
  package: string;
  effort: 'hard' | 'medium' | 'unmapped';
  /** Target-side equivalent, or what to do when there is none. */
  equivalent: string;
  note: string;
  usedBy: number;
}

export interface EffortEstimate {
  target: string;
  label: string;
  size: 'S' | 'M' | 'L' | 'XL';
  hoursLow: number;
  hoursHigh: number;
  basis: string[];
  /** Pack that covers this source -> target, when one exists. */
  pack?: { id: string; status: string };
}

export interface AssessReport {
  schema: typeof ASSESS_SCHEMA;
  project: {
    name: string;
    kind: SourceKind;
    label: string;
    versions: string[];
    /** Where the project was found inside the assessed folder; '.' = the folder itself. */
    foundIn: string;
    alsoFound: string[];
  };
  counts: {
    unit: 'screens' | 'routes' | 'endpoints';
    units: number;
    /** True when the count comes from pattern matching, not from reading the router. */
    approximate: boolean;
    dependencies: number;
    nativeModules?: number;
    extra: { label: string; count: number }[];
  };
  risks: Risk[];
  effort: EffortEstimate[];
  effortNote: string;
  packs: { id: string; title: string; status: string; shipped: boolean; url: string; to: string }[];
  nextSteps: string[];
  notes: string[];
}

// -------------------------------------------------------------------------------------------
// bounded file walking
// -------------------------------------------------------------------------------------------

const MAX_FILES = 6000;

/** Relative posix paths of files with one of `exts`, skipping dependency and build folders. */
export function walk(root: string, exts: string[], limit = MAX_FILES): string[] {
  const out: string[] = [];
  const stack = [root];
  while (stack.length && out.length < limit) {
    const dir = stack.pop() as string;
    let entries: fs.Dirent[];
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const e of entries) {
      if (e.name.startsWith('.') && e.isDirectory()) continue;
      const p = path.join(dir, e.name);
      if (e.isDirectory()) {
        if (!SKIP_DIRS.has(e.name)) stack.push(p);
      } else if (exts.some((x) => e.name.endsWith(x))) {
        out.push(path.relative(root, p).split(path.sep).join('/'));
        if (out.length >= limit) break;
      }
    }
  }
  return out.sort();
}

const countMatches = (root: string, files: string[], re: RegExp): number => {
  let n = 0;
  for (const f of files) {
    const t = readText(path.join(root, f), 400_000);
    if (t) n += [...t.matchAll(re)].length;
  }
  return n;
};

const depsOf = (dir: string): Record<string, string> => {
  const pkg = readJson(path.join(dir, 'package.json'));
  const o: Record<string, string> = {};
  for (const k of ['dependencies', 'devDependencies'])
    for (const [n, v] of Object.entries((pkg?.[k] ?? {}) as Record<string, unknown>))
      if (typeof v === 'string') o[n] = v;
  return o;
};

const runtimeDeps = (dir: string): number =>
  Object.keys((readJson(path.join(dir, 'package.json'))?.dependencies ?? {}) as object).length;

// -------------------------------------------------------------------------------------------
// effort model (a rough, documented estimate: see `effortNote`)
// -------------------------------------------------------------------------------------------

export const EFFORT_NOTE =
  'Rough hands-on hours for one developer (reading, porting, checking), not agent compute time and not a quote. ' +
  'The range is -30% / +50% around the model value. Screens are scored by the inventory (1-5), modules by their effort.';

const SCREEN_HOURS = [2, 3, 5, 8, 12];
const MODULE_HOURS = { drop: 0, easy: 1, medium: 4, hard: 12 } as const;
const APP_SHELL_HOURS = 8;

function sizeOf(hours: number): EffortEstimate['size'] {
  return hours < 40 ? 'S' : hours < 120 ? 'M' : hours < 300 ? 'L' : 'XL';
}

function estimate(
  target: string,
  label: string,
  hours: number,
  basis: string[],
  packs: PackIndexEntry[],
  packId: string,
): EffortEstimate {
  const pack = packs.find((p) => p.id === packId);
  return {
    target,
    label,
    size: sizeOf(hours),
    hoursLow: Math.round((hours * 0.7) / 5) * 5,
    hoursHigh: Math.round((hours * 1.5) / 5) * 5,
    basis,
    pack: pack ? { id: pack.id, status: pack.status } : undefined,
  };
}

// web-only packages and what replaces them in React Native / Expo (used for the web -> Expo estimate)
const WEB_ONLY: [RegExp, string][] = [
  [/^react-dom$/, 'drop (react-native renders instead)'],
  [/^react-router(-dom)?$/, 'expo-router'],
  [/^next$/, 'expo-router'],
  [/^(tailwindcss|@tailwindcss\/.*)$/, 'nativewind'],
  [/^styled-components$/, 'styled-components/native'],
  [/^framer-motion$/, 'react-native-reanimated'],
  [/^@(mui|material-ui)\/.*$/, 'react-native-paper'],
  [/^(antd|@chakra-ui\/.*|@radix-ui\/.*|bootstrap|react-bootstrap)$/, 'rebuild with React Native components'],
  [/^(recharts|chart\.js|react-chartjs-2|d3)$/, 'react-native-svg + victory-native'],
  [/^(react-helmet|react-helmet-async)$/, 'drop (no document head)'],
  [
    /^(react-hook-form|zustand|redux|@reduxjs\/toolkit|axios|@tanstack\/react-query|zod|date-fns)$/,
    'works as is',
  ],
];

// -------------------------------------------------------------------------------------------
// per-kind assessment
// -------------------------------------------------------------------------------------------

interface Partial_ {
  counts: AssessReport['counts'];
  risks: Risk[];
  effort: EffortEstimate[];
  notes: string[];
  steps: string[];
}

function assessRn(abs: string, packs: PackIndexEntry[]): Partial_ {
  const notes: string[] = [];
  const inv = scanProject(abs);
  const used = inv.modules.filter((m) => m.usedBy.length > 0 || m.usedInLayouts);
  const native = inv.modules.filter((m) => m.status !== 'js-only');
  const risks: Risk[] = inv.modules
    .filter((m) => m.status === 'unmapped-native' || m.effort === 'hard')
    .map((m) => ({
      package: m.package,
      effort: m.status === 'unmapped-native' ? ('unmapped' as const) : ('hard' as const),
      equivalent: m.status === 'unmapped-native' ? 'no mapping yet: check by hand' : m.swiftui,
      note: m.note,
      usedBy: m.usedBy.length,
    }))
    .sort((a, b) => b.usedBy - a.usedBy || a.package.localeCompare(b.package));
  const screenHours = inv.routes.reduce(
    (s, r) => s + SCREEN_HOURS[Math.max(0, Math.min(4, r.difficulty - 1))],
    0,
  );
  const moduleHours = used.reduce((s, m) => s + MODULE_HOURS[m.effort], 0);
  const base = screenHours + moduleHours + APP_SHELL_HOURS;
  const basis = [
    `${inv.routes.length} screens by difficulty: ${screenHours} h`,
    `${used.filter((m) => m.effort !== 'drop').length} native/JS modules in use: ${moduleHours} h`,
    `app shell (navigation, theme, build): ${APP_SHELL_HOURS} h`,
  ];
  const effort = [
    estimate(
      'swiftui',
      'SwiftUI (iOS)',
      base,
      [...basis, 'verified screen by screen with rwa parity'],
      packs,
      'expo-to-swiftui',
    ),
    estimate(
      'jetpack-compose',
      'Jetpack Compose (Android)',
      base * 1.2,
      [...basis, '+20%: no Compose pack, module table or parity driver yet'],
      packs,
      'expo-to-compose',
    ),
    estimate(
      'flutter',
      'Flutter (Android first)',
      base * 1.3,
      [...basis, '+30%: one measured port (Streakly), no per-package table for Flutter yet'],
      packs,
      'expo-to-flutter',
    ),
  ];
  if (inv.routes.length === 0)
    notes.push('No routes found: is this the folder with app.json and the router?');
  for (const w of inv.warnings.slice(0, 3)) notes.push(w);
  return {
    counts: {
      unit: 'screens',
      units: inv.routes.length,
      approximate: false,
      dependencies: inv.modules.length,
      nativeModules: native.length,
      extra: inv.navigators.length ? [{ label: 'navigators', count: inv.navigators.length }] : [],
    },
    risks,
    effort,
    notes,
    steps: [
      'rwa inventory . --init     (routes, deep links, port order, starter config)',
      'rwa doctor                  (Xcode, simulator, Maestro, ffmpeg)',
      'Port the easiest screen first; it is done when rwa parity <screen> prints PASS',
    ],
  };
}

function assessFlutter(abs: string, packs: PackIndexEntry[]): Partial_ {
  const inv = scanFlutter(abs);
  const used = inv.modules.filter(
    (m) => m.status !== 'sdk' && (m.usedBy.length > 0 || m.status === 'mapped'),
  );
  const risks: Risk[] = inv.modules
    .filter((m) => m.status === 'unmapped' || m.effort === 'hard')
    .map((m) => ({
      package: m.package,
      effort: m.status === 'unmapped' ? ('unmapped' as const) : ('hard' as const),
      equivalent: m.expo,
      note: m.note,
      usedBy: m.usedBy.length,
    }))
    .sort((a, b) => b.usedBy - a.usedBy || a.package.localeCompare(b.package));
  const screenHours = inv.routes.reduce(
    (sum, r) => sum + SCREEN_HOURS[Math.max(0, Math.min(4, r.difficulty - 1))],
    0,
  );
  const moduleHours = used.reduce((sum, m) => sum + MODULE_HOURS[m.effort], 0);
  const base = screenHours + moduleHours + APP_SHELL_HOURS;
  const basis = [
    `${inv.routes.length} screens by difficulty: ${screenHours} h`,
    `${used.length} plugins and packages in use: ${moduleHours} h`,
    `app shell (navigation, theme, build): ${APP_SHELL_HOURS} h`,
  ];
  const notes = [...inv.warnings];
  if (inv.routes.length === 0) notes.push('No screens found: is this the folder with pubspec.yaml?');
  return {
    counts: {
      unit: 'screens',
      units: inv.routes.length,
      approximate: inv.routes.some((r) => r.source === 'class'),
      dependencies: inv.modules.filter((m) => m.status !== 'sdk').length,
      nativeModules: inv.modules.filter((m) => m.status === 'mapped').length,
      extra: [
        { label: 'dart files', count: inv.dartFiles },
        ...(inv.platformChannels.length
          ? [{ label: 'platform channels', count: inv.platformChannels.length }]
          : []),
      ],
    },
    risks,
    effort: [
      estimate(
        'react-native-expo',
        'React Native / Expo',
        base * 1.2,
        [...basis, '+20%: Flutter-to-Expo has no measured proof yet (pack is experimental)'],
        packs,
        'flutter-to-expo',
      ),
    ],
    notes,
    steps: [
      'rwa inventory .            (routes, router, packages, platform channels, port order)',
      'Port the easiest screen first; check each screen against the original on a device',
    ],
  };
}

function assessWeb(abs: string, kind: SourceKind, packs: PackIndexEntry[]): Partial_ {
  const files = walk(abs, ['.tsx', '.jsx', '.ts', '.js', '.mjs']);
  const notes: string[] = [];
  let units = files.filter((f) => /(^|\/)app\/(?:.*\/)?page\.(t|j)sx?$/.test(f)).length;
  if (kind === 'next') {
    units += files.filter(
      (f) => /(^|\/)pages\//.test(f) && !/(^|\/)pages\/(api\/|_)/.test(f) && /\.(t|j)sx?$/.test(f),
    ).length;
  }
  const routers = files.filter((f) => {
    const t = readText(path.join(abs, f), 400_000);
    return !!t && /react-router|createBrowserRouter|createRoutesFromElements/.test(t);
  });
  if (units === 0 && routers.length) {
    units = countMatches(abs, routers, /<Route\b/g);
    if (units === 0) units = countMatches(abs, routers, /\bpath:\s*['"`]/g);
  }
  if (units === 0)
    notes.push('No router found (no Next.js pages, no react-router): counted as 0 routes, maybe one page.');
  const deps = depsOf(abs);
  const webOnly = Object.keys(deps)
    .map((n) => ({ n, hit: WEB_ONLY.find(([re]) => re.test(n)) }))
    .filter((x): x is { n: string; hit: [RegExp, string] } => !!x.hit);
  const risks: Risk[] = webOnly
    .filter((x) => !/works as is|^drop/.test(x.hit[1]))
    .map((x) => ({
      package: x.n,
      effort: 'medium' as const,
      equivalent: x.hit[1],
      note: 'Web-only package: replace it, do not copy it.',
      usedBy: 0,
    }));
  const hours = units * 4 + risks.length * 3 + 16;
  const basis = [
    `${units} routes x 4 h: ${units * 4} h`,
    `${risks.length} web-only packages x 3 h: ${risks.length * 3} h`,
    'app shell: 16 h',
  ];
  return {
    counts: {
      unit: 'routes',
      units,
      approximate: true,
      dependencies: runtimeDeps(abs),
      extra: [{ label: 'web-only packages', count: webOnly.length }],
    },
    risks,
    effort: [
      estimate(
        'react-native-expo',
        'React Native / Expo',
        hours,
        [...basis, 'logic and state carry over; UI is rebuilt'],
        packs,
        'react-web-to-expo',
      ),
    ],
    notes,
    steps: [
      'List every route and the data each one loads before you start',
      'Check PACKS.md for a web-to-Expo pack, or request one',
    ],
  };
}

function assessBackendOrOther(abs: string, kind: SourceKind): Partial_ {
  const extra: { label: string; count: number }[] = [];
  let units = 0;
  let deps = 0;
  const notes = ['Detection and counts only: no effort estimate for this stack yet.'];
  if (kind === 'laravel') {
    const routeFiles = walk(path.join(abs, 'routes'), ['.php']);
    units = countMatches(
      path.join(abs, 'routes'),
      routeFiles,
      /Route::(?:get|post|put|patch|delete|any|match|resource|apiResource)\s*\(/g,
    );
    extra.push({
      label: 'controllers',
      count: walk(path.join(abs, 'app/Http/Controllers'), ['.php']).length,
    });
    extra.push({ label: 'models', count: walk(path.join(abs, 'app/Models'), ['.php']).length });
    extra.push({ label: 'migrations', count: walk(path.join(abs, 'database/migrations'), ['.php']).length });
    deps = Object.keys((readJson(path.join(abs, 'composer.json'))?.require ?? {}) as object).length;
  } else if (kind === 'django') {
    const py = walk(abs, ['.py']);
    const urls = py.filter((f) => f.endsWith('urls.py'));
    units = countMatches(abs, urls, /\b(?:re_)?path\s*\(/g);
    extra.push({
      label: 'models',
      count: countMatches(
        abs,
        py.filter((f) => f.endsWith('models.py')),
        /^class\s+\w+\(.*Model.*\):/gm,
      ),
    });
    extra.push({ label: 'apps', count: py.filter((f) => f.endsWith('apps.py')).length });
  } else if (kind === 'flask' || kind === 'fastapi') {
    const py = walk(abs, ['.py']);
    units = countMatches(abs, py, /@\w+\.(?:route|get|post|put|patch|delete)\s*\(/g);
    extra.push({ label: 'python files', count: py.length });
  } else if (kind === 'express' || kind === 'nestjs') {
    const files = walk(abs, ['.ts', '.js', '.mjs', '.cjs']);
    units =
      kind === 'express'
        ? countMatches(abs, files, /\b(?:app|router|api)\.(?:get|post|put|patch|delete)\s*\(/g)
        : countMatches(abs, files, /@(?:Get|Post|Put|Patch|Delete)\s*\(/g);
    extra.push({ label: 'source files', count: files.length });
    deps = runtimeDeps(abs);
  } else if (kind === 'rails') {
    const rb = walk(path.join(abs, 'config'), ['routes.rb']);
    units = countMatches(
      path.join(abs, 'config'),
      rb,
      /^\s*(?:get|post|put|patch|delete|resources|resource|root)\b/gm,
    );
    extra.push({ label: 'models', count: walk(path.join(abs, 'app/models'), ['.rb']).length });
  } else {
    const files = walk(abs, ['.vue', '.svelte', '.ts', '.tsx', '.js']);
    extra.push({ label: 'source files', count: files.length });
    deps = runtimeDeps(abs);
    if (kind === 'vue')
      units = files.filter((f) => /(^|\/)(views|pages)\//.test(f) && f.endsWith('.vue')).length;
    if (kind === 'angular')
      units = countMatches(
        abs,
        files.filter((f) => f.endsWith('.ts')),
        /\bpath:\s*['"]/g,
      );
    if (kind === 'svelte') units = files.filter((f) => /\+page\.svelte$/.test(f)).length;
  }
  const isBackend = ['laravel', 'django', 'flask', 'fastapi', 'express', 'nestjs', 'rails'].includes(kind);
  return {
    counts: {
      unit: isBackend ? 'endpoints' : 'routes',
      units,
      approximate: true,
      dependencies: deps,
      extra,
    },
    risks: [],
    effort: [],
    notes,
    steps: [
      'Check PACKS.md: a pack for your pair may exist or be in progress',
      isBackend
        ? 'Backend ports are checked by comparing responses and side effects; this mode is on the roadmap'
        : 'Not supported yet: request this migration',
    ],
  };
}

export function assess(root: string): AssessReport {
  const abs = path.resolve(root);
  if (!fs.existsSync(abs) || !fs.statSync(abs).isDirectory()) throw new Error(`${root} is not a folder`);
  const { detection, others } = detectProject(abs);
  const proj = path.join(abs, detection.dir === '.' ? '' : detection.dir);
  const index = loadPackIndex();

  let part: Partial_;
  const k = detection.kind;
  if (k === 'expo' || k === 'react-native') {
    try {
      part = assessRn(proj, index);
    } catch (e) {
      part = {
        counts: { unit: 'screens', units: 0, approximate: true, dependencies: 0, extra: [] },
        risks: [],
        effort: [],
        notes: [`The React Native scan failed (${(e as Error).message}); only detection is reported.`],
        steps: ['Run rwa inventory . to see the full error'],
      };
    }
  } else if (k === 'flutter') {
    try {
      part = assessFlutter(proj, index);
    } catch (e) {
      part = {
        counts: { unit: 'screens', units: 0, approximate: true, dependencies: 0, extra: [] },
        risks: [],
        effort: [],
        notes: [`The Flutter scan failed (${(e as Error).message}); only detection is reported.`],
        steps: ['Run rwa inventory . to see the full error'],
      };
    }
  } else if (k === 'next' || k === 'react-web') part = assessWeb(proj, k, index);
  else if (k === 'unknown')
    part = {
      counts: { unit: 'routes', units: 0, approximate: true, dependencies: 0, extra: [] },
      risks: [],
      effort: [],
      notes: [
        'No package.json, pubspec.yaml, composer.json, manage.py, Gemfile or Python requirements found.',
      ],
      steps: ['Point assess at the project folder: rwa assess path/to/app'],
    };
  else part = assessBackendOrOther(proj, k);

  const packs = index
    .filter((p) => detection.frameworkId && p.from.framework === detection.frameworkId)
    .map((p) => ({
      id: p.id,
      title: p.title,
      status: p.status,
      shipped: p.shipped,
      url: p.url,
      to: p.to.framework,
    }));
  const steps = [...part.steps];
  if (packs.length === 0 && detection.kind !== 'unknown')
    steps.push(`No pack for ${detection.label} yet. Request one: ${REQUEST_URL}`);
  return {
    schema: ASSESS_SCHEMA,
    project: {
      name: path.basename(abs),
      kind: detection.kind,
      label: detection.label,
      versions: detection.versions,
      foundIn: detection.dir,
      alsoFound: others.map((o) => `${o.dir} (${o.label})`),
    },
    counts: part.counts,
    risks: part.risks,
    effort: part.effort,
    effortNote: EFFORT_NOTE,
    packs,
    nextSteps: steps,
    notes: part.notes,
  };
}

import fs from 'node:fs';
import path from 'node:path';

import { type Effort, lookupModule } from './modules.js';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type Framework = 'expo-router' | 'react-navigation' | 'unknown';
export type Stage = 'static' | 'form' | 'list' | 'detail';

export interface RouteInfo {
  /** URL-style route, e.g. `/habit/[id]` (expo-router) or `/user/:id` (react-navigation). */
  route: string;
  /** Screen name for react-navigation apps (`Profile`). */
  screenName?: string;
  /** Entry file, relative to the project root. */
  file: string;
  /** Dynamic segment names (`id`, `rest`). */
  dynamic: string[];
  /** True when the screen needs seed data (a real id) to render. */
  needsFixture: boolean;
  /** Query-string parameters the screen reads (`useLocalSearchParams`); a trailing `?` marks an optional one. */
  query: string[];
  /** `scheme://habit/<id>` with placeholders; absent without a scheme. */
  exampleUrl?: string;
  /** Whether a deep link can open this screen (react-navigation: only with a `linking` path). */
  deepLinkable: boolean;
  /** Nearest `_layout` file (expo-router). */
  layout?: string;
  /** Route groups the file sits in, e.g. `(tabs)`. */
  group?: string;
  /** Local files reached through imports, excluding the entry file. */
  components: string[];
  /** npm packages reached through imports (React and RN core excluded). */
  packages: string[];
  /** react-native APIs imported by the reached files (ScrollView, TextInput, ...). */
  rnCore: string[];
  /** Total lines of the entry file and everything it reaches. */
  lines: number;
  difficulty: number;
  difficultyReasons: string[];
}

export interface ModuleUse {
  package: string;
  version: string;
  swiftui: string;
  effort: Effort;
  note: string;
  status: 'mapped' | 'unmapped-native' | 'js-only';
  /** Routes that reach the package; empty means it is only in package.json (or only in layouts). */
  usedBy: string[];
  usedInLayouts: boolean;
}

export interface PortStep {
  route: string;
  /** Query-string parameters of the screen (`id?` = optional), see RouteInfo.query. */
  query?: string[];
  stage: Stage;
  difficulty: number;
  lines: number;
  reason: string;
}

export interface Inventory {
  root: string;
  name: string;
  framework: Framework;
  expoSdk?: string;
  reactNative?: string;
  bundleId?: string;
  schemes: string[];
  /** Folder holding the expo-router files, relative to the root. */
  routesDir?: string;
  routes: RouteInfo[];
  /** expo-router layouts (not routes). */
  layouts: string[];
  /** Special files (`+not-found`, `+api` ...) and other facts about the router. */
  notes: string[];
  /** react-navigation navigators found (`native-stack`, `bottom-tabs` ...). */
  navigators: string[];
  /** react-native core APIs used anywhere in the reached code. */
  rnCoreUsage: string[];
  modules: ModuleUse[];
  portOrder: PortStep[];
  warnings: string[];
}

// ---------------------------------------------------------------------------
// File system helpers
// ---------------------------------------------------------------------------

const SKIP_DIRS = new Set([
  'node_modules',
  'Pods',
  'build',
  'dist',
  '.git',
  '.expo',
  'android',
  'ios',
  'coverage',
]);
const CODE_EXTS = ['.tsx', '.ts', '.jsx', '.js'];

const toPosix = (p: string): string => p.split(path.sep).join('/');

function readText(file: string): string | undefined {
  try {
    return fs.readFileSync(file, 'utf8');
  } catch {
    return undefined;
  }
}

/**
 * Parses JSON that may contain comments and trailing commas (tsconfig.json).
 * String-aware, so a `/*` inside a path pattern such as `"@/*"` is left alone.
 */
export function parseJsonLoose(text: string): unknown {
  let out = '';
  let i = 0;
  while (i < text.length) {
    const ch = text[i];
    if (ch === '"') {
      let j = i + 1;
      while (j < text.length && text[j] !== '"') j += text[j] === '\\' ? 2 : 1;
      out += text.slice(i, j + 1);
      i = j + 1;
    } else if (ch === '/' && text[i + 1] === '/') {
      while (i < text.length && text[i] !== '\n') i++;
    } else if (ch === '/' && text[i + 1] === '*') {
      const end = text.indexOf('*/', i + 2);
      i = end < 0 ? text.length : end + 2;
    } else {
      out += ch;
      i++;
    }
  }
  return JSON.parse(out.replace(/,(\s*[}\]])/g, '$1'));
}

function readJson(file: string, loose = false): Record<string, unknown> | undefined {
  const text = readText(file);
  if (text === undefined) return undefined;
  try {
    const v = loose ? parseJsonLoose(text) : JSON.parse(text);
    return v && typeof v === 'object' ? (v as Record<string, unknown>) : undefined;
  } catch {
    return undefined;
  }
}

/** Lists files below `dir`, skipping dependency, build and dot folders. */
function walk(dir: string, out: string[] = []): string[] {
  let entries: fs.Dirent[];
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return out;
  }
  for (const ent of entries) {
    if (ent.name.startsWith('.') || SKIP_DIRS.has(ent.name)) continue;
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) walk(full, out);
    else out.push(full);
  }
  return out;
}

const asString = (v: unknown): string | undefined => (typeof v === 'string' ? v : undefined);
const asRecord = (v: unknown): Record<string, unknown> =>
  v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {};

// ---------------------------------------------------------------------------
// Import parsing and resolution
// ---------------------------------------------------------------------------

export interface ImportRef {
  spec: string;
  /** Raw import clause (`Foo, { Bar as Baz }`), empty for side-effect/re-export-all forms. */
  clause: string;
}

function stripComments(text: string): string {
  return text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
}

/**
 * Finds every runtime import in a source file: `import x from`, `import 'x'`,
 * `export ... from 'x'`, `require('x')` and `import('x')`. Type-only imports
 * (`import type`, `export type`) are skipped because they vanish at runtime.
 */
export function parseImports(source: string): ImportRef[] {
  const text = stripComments(source);
  const refs: ImportRef[] = [];
  const add = (spec: string, clause = '') => refs.push({ spec, clause });

  for (const m of text.matchAll(/\bimport\s+(type\s+)?([^'";]*?)\s*from\s*['"]([^'"]+)['"]/g)) {
    if (!m[1]) add(m[3], m[2]);
  }
  for (const m of text.matchAll(/\bimport\s*['"]([^'"]+)['"]/g)) add(m[1]);
  for (const m of text.matchAll(
    /\bexport\s+(type\s+)?(\*(?:\s+as\s+\w+)?|\{[^}]*\})\s*from\s*['"]([^'"]+)['"]/g,
  )) {
    if (!m[1]) add(m[3]);
  }
  for (const m of text.matchAll(/\b(?:require|import)\(\s*['"]([^'"]+)['"]\s*\)/g)) add(m[1]);
  return refs;
}

/** Names imported from `react-native` in a file (`{ ScrollView, Animated as A }` -> ScrollView, Animated). */
function reactNativeNames(refs: ImportRef[]): string[] {
  const names: string[] = [];
  for (const r of refs) {
    if (r.spec !== 'react-native') continue;
    const braces = /\{([^}]*)\}/.exec(r.clause);
    if (!braces) continue;
    for (const part of braces[1].split(',')) {
      const name = part
        .trim()
        .split(/\s+as\s+/)[0]
        .replace(/^type\s+/, '');
      if (name) names.push(name);
    }
  }
  return names;
}

/** react-native APIs worth reporting: they decide how hard a screen is to port. */
const RN_CORE_OF_INTEREST = new Set([
  'ScrollView',
  'FlatList',
  'SectionList',
  'VirtualizedList',
  'TextInput',
  'Switch',
  'Modal',
  'Animated',
  'Pressable',
  'KeyboardAvoidingView',
  'RefreshControl',
  'ActivityIndicator',
  'Alert',
  'Share',
  'Linking',
  'PanResponder',
  'LayoutAnimation',
  'Keyboard',
  'Vibration',
  'Appearance',
  'ImageBackground',
]);

interface PathAlias {
  prefix: string;
  suffix: string;
  wildcard: boolean;
  targets: string[];
}

interface Resolver {
  root: string;
  aliases: PathAlias[];
  baseUrl?: string;
  /** True when no tsconfig `paths` exist, so `@/` and `~/` fall back to root and src/. */
  guessAliases: boolean;
}

/** Reads `compilerOptions.paths` and `baseUrl`, following relative `extends` chains. */
function loadResolver(root: string): Resolver {
  const aliases: PathAlias[] = [];
  let baseUrl: string | undefined;
  const visit = (file: string, depth: number) => {
    const ts = readJson(file, true);
    if (!ts || depth > 3) return;
    const ext = asString(ts.extends);
    if (ext?.startsWith('.'))
      visit(path.resolve(path.dirname(file), ext.endsWith('.json') ? ext : `${ext}.json`), depth + 1);
    const co = asRecord(ts.compilerOptions);
    const dir = path.dirname(file);
    const bu = asString(co.baseUrl);
    if (bu) baseUrl = path.resolve(dir, bu);
    const paths = asRecord(co.paths);
    for (const [key, val] of Object.entries(paths)) {
      if (!Array.isArray(val)) continue;
      const star = key.indexOf('*');
      aliases.push({
        prefix: star < 0 ? key : key.slice(0, star),
        suffix: star < 0 ? '' : key.slice(star + 1),
        wildcard: star >= 0,
        targets: val
          .filter((t): t is string => typeof t === 'string')
          .map((t) => path.resolve(baseUrl ?? dir, t)),
      });
    }
  };
  visit(path.join(root, 'tsconfig.json'), 0);
  // Longest prefix wins, as in TypeScript.
  aliases.sort((a, b) => b.prefix.length - a.prefix.length);
  return { root, aliases, baseUrl, guessAliases: aliases.length === 0 };
}

const fileCache = new Map<string, boolean>();
function isFile(p: string): boolean {
  let v = fileCache.get(p);
  if (v === undefined) {
    try {
      v = fs.statSync(p).isFile();
    } catch {
      v = false;
    }
    fileCache.set(p, v);
  }
  return v;
}

/**
 * Metro tries platform files first (`x.ios.tsx`, `x.native.tsx`) and then the base file.
 * `.web`/`.android` variants are never picked: we only care about the iOS build.
 */
function resolveFile(base: string): string | undefined {
  const stem = ['.js', '.jsx'].includes(path.extname(base))
    ? [base, base.slice(0, -path.extname(base).length)]
    : [base];
  for (const b of stem) {
    if (CODE_EXTS.includes(path.extname(b)) && isFile(b)) return b;
    for (const plat of ['.ios', '.native', '']) {
      for (const ext of CODE_EXTS) if (isFile(b + plat + ext)) return b + plat + ext;
    }
  }
  for (const plat of ['.ios', '.native', '']) {
    for (const ext of CODE_EXTS) {
      const f = path.join(base, `index${plat}${ext}`);
      if (isFile(f)) return f;
    }
  }
  return undefined;
}

export type Resolved =
  { kind: 'file'; file: string } | { kind: 'package'; name: string } | { kind: 'ignored' };

const NODE_BUILTINS = new Set([
  'fs',
  'path',
  'os',
  'url',
  'util',
  'events',
  'stream',
  'crypto',
  'buffer',
  'assert',
]);

function packageName(spec: string): string {
  const parts = spec.split('/');
  return spec.startsWith('@') ? parts.slice(0, 2).join('/') : parts[0];
}

/** Resolves an import specifier to a local file, an npm package, or nothing we care about. */
export function resolveImport(spec: string, from: string, r: Resolver): Resolved {
  if (spec.startsWith('.')) {
    const f = resolveFile(path.resolve(path.dirname(from), spec));
    return f ? { kind: 'file', file: f } : { kind: 'ignored' };
  }
  if (spec.startsWith('node:') || NODE_BUILTINS.has(spec)) return { kind: 'ignored' };
  for (const a of r.aliases) {
    if (!spec.startsWith(a.prefix) || !spec.endsWith(a.suffix) || (!a.wildcard && spec !== a.prefix))
      continue;
    const rest = a.wildcard ? spec.slice(a.prefix.length, spec.length - a.suffix.length) : '';
    for (const t of a.targets) {
      const f = resolveFile(a.wildcard ? t.replace('*', rest) : t);
      if (f) return { kind: 'file', file: f };
    }
  }
  if (r.guessAliases && /^[@~]\//.test(spec)) {
    for (const dir of [r.root, path.join(r.root, 'src')]) {
      const f = resolveFile(path.join(dir, spec.slice(2)));
      if (f) return { kind: 'file', file: f };
    }
    return { kind: 'ignored' };
  }
  if (r.baseUrl) {
    const f = resolveFile(path.join(r.baseUrl, spec));
    if (f) return { kind: 'file', file: f };
  }
  if (/^[@~#]\//.test(spec) || !/^(@[\w.-]+\/)?[\w.-]+/.test(spec)) return { kind: 'ignored' };
  return { kind: 'package', name: packageName(spec) };
}

// ---------------------------------------------------------------------------
// Transitive reach of a screen
// ---------------------------------------------------------------------------

interface FileFacts {
  lines: number;
  imports: ImportRef[];
  rnCore: string[];
  query: string[];
}

/**
 * Query-string parameters read through expo-router's `useLocalSearchParams<{ id?: string }>()`
 * (typed generic) or `const { id } = useLocalSearchParams()`. Optional ones end with `?`.
 */
export function queryParamsOf(text: string): string[] {
  const out = new Set<string>();
  const re = /\buse(?:Local|Global)?SearchParams\s*(?:<\s*\{([^}]*)\}\s*>)?\s*\(/g;
  for (const m of text.matchAll(re)) {
    if (m[1]) {
      for (const part of m[1].split(/[;,]/)) {
        const k = /^\s*([A-Za-z_$][\w$]*)(\??)\s*:/.exec(part);
        if (k) out.add(k[1] + k[2]);
      }
    } else {
      const before = text.slice(Math.max(0, (m.index ?? 0) - 160), m.index);
      const d = /\{([^}]*)\}\s*=\s*$/.exec(before);
      if (d)
        for (const name of d[1].split(',')) {
          const k = /^\s*([A-Za-z_$][\w$]*)/.exec(name);
          if (k) out.add(k[1]);
        }
    }
  }
  return [...out];
}

export interface Reach {
  files: string[];
  /** Packages and react-native APIs imported directly by each reached file. */
  byFile: Map<string, { packages: Set<string>; rnCore: string[]; lines: number }>;
  packages: Set<string>;
  rnCore: Set<string>;
  lines: number;
  query: Set<string>;
}

const CORE_PKGS = new Set(['react', 'react-native', 'react-dom']);

class Analyzer {
  private cache = new Map<string, FileFacts>();
  constructor(readonly resolver: Resolver) {}

  facts(file: string): FileFacts {
    let f = this.cache.get(file);
    if (!f) {
      const text = readText(file) ?? '';
      const imports = parseImports(text);
      f = {
        lines: text === '' ? 0 : text.split('\n').length,
        imports,
        rnCore: reactNativeNames(imports).filter((n) => RN_CORE_OF_INTEREST.has(n)),
        query: queryParamsOf(text),
      };
      this.cache.set(file, f);
    }
    return f;
  }

  /** Follows imports from `entry` through every local file (relative, alias, index files). */
  reach(entry: string): Reach {
    const seen = new Set<string>([entry]);
    const queue = [entry];
    const packages = new Set<string>();
    const rnCore = new Set<string>();
    const query = new Set<string>();
    const byFile: Reach['byFile'] = new Map();
    let lines = 0;
    while (queue.length) {
      const file = queue.pop() as string;
      const f = this.facts(file);
      const own = { packages: new Set<string>(), rnCore: f.rnCore, lines: f.lines };
      byFile.set(file, own);
      lines += f.lines;
      for (const n of f.rnCore) rnCore.add(n);
      for (const q of f.query) query.add(q);
      for (const imp of f.imports) {
        const res = resolveImport(imp.spec, file, this.resolver);
        if (res.kind === 'file' && !seen.has(res.file)) {
          seen.add(res.file);
          queue.push(res.file);
        } else if (res.kind === 'package' && !CORE_PKGS.has(res.name)) {
          packages.add(res.name);
          own.packages.add(res.name);
        }
      }
    }
    return { files: [...seen], byFile, packages, rnCore, lines, query };
  }
}

// ---------------------------------------------------------------------------
// Difficulty
// ---------------------------------------------------------------------------

const CHART_PKGS = [
  'react-native-svg',
  '@shopify/react-native-skia',
  'victory-native',
  'react-native-gifted-charts',
  'react-native-chart-kit',
];
const GESTURE_PKGS = [
  'react-native-reanimated',
  'react-native-gesture-handler',
  'react-native-worklets',
  '@gorhom/bottom-sheet',
];
const HEAVY_PKGS = [
  'react-native-maps',
  'expo-maps',
  'expo-camera',
  'react-native-vision-camera',
  'react-native-webview',
  'expo-video',
  'expo-av',
];
const LIST_PKGS = ['@shopify/flash-list'];
const LIST_CORE = ['FlatList', 'SectionList', 'VirtualizedList'];
const FORM_PKGS = [
  'react-hook-form',
  '@react-native-community/datetimepicker',
  '@react-native-picker/picker',
];

const pick = (set: Set<string>, names: string[]): string[] => names.filter((n) => set.has(n));

interface Signals {
  packages: Set<string>;
  rnCore: Set<string>;
  files: string[];
  lines: number;
  dynamic: boolean;
}

/**
 * Scores a screen 1-5. Each signal adds points (see below). The caller passes only the files that
 * are specific to the screen: files that most screens reach (a shared store or UI kit) would
 * otherwise give every screen the same score.
 */
export function scoreDifficulty(s: Signals): { difficulty: number; reasons: string[] } {
  const reasons: string[] = [];
  let points = 0;
  const add = (p: number, why: string) => {
    points += p;
    reasons.push(why);
  };
  const charts = pick(s.packages, CHART_PKGS);
  const chartFiles = s.files.filter((f) => /chart|graph/i.test(path.basename(f)));
  if (charts.length || chartFiles.length)
    add(2, `charts/graphics (${charts.join(', ') || chartFiles.map((f) => path.basename(f)).join(', ')})`);
  const gestures = pick(s.packages, GESTURE_PKGS);
  if (gestures.length) add(2, `gestures/animation (${gestures.join(', ')})`);
  const heavy = pick(s.packages, HEAVY_PKGS);
  if (heavy.length) add(2, `maps/camera/webview/media (${heavy.join(', ')})`);
  const lists = [...pick(s.rnCore, LIST_CORE), ...pick(s.packages, LIST_PKGS)];
  if (lists.length) add(1, `lists (${lists.join(', ')})`);
  const forms = [...pick(s.rnCore, ['TextInput']), ...pick(s.packages, FORM_PKGS)];
  if (forms.length) add(1, `text inputs/forms (${forms.join(', ')})`);
  const comps = s.files.length - 1;
  if (comps >= 15) add(2, `many components (${comps} files)`);
  else if (comps >= 8) add(1, `${comps} component files`);
  if (s.lines > 800) add(1, `${s.lines} lines of code`);
  if (s.dynamic) add(1, 'dynamic data (needs a seed fixture)');
  return { difficulty: Math.min(5, 1 + Math.round(points * 0.6)), reasons };
}

// ---------------------------------------------------------------------------
// Project metadata
// ---------------------------------------------------------------------------

interface Meta {
  name: string;
  bundleId?: string;
  schemes: string[];
  expoConfig: Record<string, unknown>;
}

function plistStrings(xml: string, key: string): string[] {
  const m = new RegExp(`<key>${key}</key>\\s*<array>([\\s\\S]*?)</array>`).exec(xml);
  return m ? [...m[1].matchAll(/<string>([^<]*)<\/string>/g)].map((x) => x[1]) : [];
}

function plistString(xml: string, key: string): string | undefined {
  return new RegExp(`<key>${key}</key>\\s*<string>([^<]*)</string>`).exec(xml)?.[1];
}

function findInfoPlist(root: string): string | undefined {
  const ios = path.join(root, 'ios');
  let dirs: fs.Dirent[];
  try {
    dirs = fs.readdirSync(ios, { withFileTypes: true });
  } catch {
    return undefined;
  }
  for (const d of dirs) {
    if (
      !d.isDirectory() ||
      d.name === 'Pods' ||
      d.name.endsWith('.xcodeproj') ||
      d.name.endsWith('.xcworkspace')
    )
      continue;
    const f = path.join(ios, d.name, 'Info.plist');
    if (isFile(f)) return f;
  }
  return undefined;
}

/** First literal PRODUCT_BUNDLE_IDENTIFIER in the Xcode project (Info.plist only has `$(...)`). */
function bundleIdFromPbxproj(root: string): string | undefined {
  try {
    for (const d of fs.readdirSync(path.join(root, 'ios'))) {
      if (!d.endsWith('.xcodeproj')) continue;
      const text = readText(path.join(root, 'ios', d, 'project.pbxproj')) ?? '';
      const m = /PRODUCT_BUNDLE_IDENTIFIER = "?([A-Za-z0-9.-]+)"?;/.exec(text);
      if (m && !m[1].includes('$')) return m[1];
    }
  } catch {
    /* no ios folder */
  }
  return undefined;
}

function readMeta(root: string, pkg: Record<string, unknown>): Meta {
  const appJson = readJson(path.join(root, 'app.json'));
  const expoConfig = asRecord(appJson?.expo ?? appJson);
  const schemes: string[] = [];
  const sc = expoConfig.scheme;
  if (typeof sc === 'string') schemes.push(sc);
  else if (Array.isArray(sc)) schemes.push(...sc.filter((x): x is string => typeof x === 'string'));

  let bundleId = asString(asRecord(expoConfig.ios).bundleIdentifier);
  let name = asString(expoConfig.name);
  const plistFile = findInfoPlist(root);
  if (plistFile) {
    const xml = readText(plistFile) ?? '';
    for (const s of plistStrings(xml, 'CFBundleURLSchemes')) if (!schemes.includes(s)) schemes.push(s);
    const id = plistString(xml, 'CFBundleIdentifier');
    if (!bundleId) bundleId = id && !id.includes('$') ? id : bundleIdFromPbxproj(root);
    name ??= plistString(xml, 'CFBundleDisplayName') ?? plistString(xml, 'CFBundleName');
  }
  return { name: name ?? asString(pkg.name) ?? path.basename(root), bundleId, schemes, expoConfig };
}

// ---------------------------------------------------------------------------
// expo-router
// ---------------------------------------------------------------------------

const SPECIAL_FILES = ['+not-found', '+html', '+native-intent'];

interface RouteFile {
  abs: string;
  /** Route path without groups, e.g. `/habit/[id]`. */
  route: string;
  dynamic: string[];
  groups: string[];
  /** Directory of the file below the routes folder (for layout lookup). */
  dir: string;
  platformRank: number;
}

interface RouterWalk {
  routes: RouteFile[];
  layouts: Map<string, string>;
  notes: string[];
}

const DYNAMIC_SEG = /^\[\[?(\.\.\.)?([^\]]+)\]\]?$/;

/**
 * Walks an expo-router folder using its file conventions:
 * `_layout` is a layout, `(group)` folders vanish from the URL, `[id]` is a dynamic
 * segment, `[...rest]` a catch-all, `index` is the folder path, `+api` files are
 * server routes, `+not-found`/`+html`/`+native-intent` are special files and
 * `.web`/`.android` variants are not part of the iOS app.
 */
export function walkExpoRouter(root: string, appDir: string): RouterWalk {
  const byRoute = new Map<string, RouteFile>();
  const layouts = new Map<string, string>();
  const notes: string[] = [];
  for (const abs of walk(appDir)) {
    const rel = toPosix(path.relative(appDir, abs));
    const ext = path.extname(rel);
    if (!CODE_EXTS.includes(ext) || /\.d\.ts$|\.(test|spec)\./.test(rel)) continue;
    let base = rel.slice(0, -ext.length);
    const plat = /\.(ios|android|web|native)$/.exec(base)?.[1];
    if (plat) base = base.slice(0, -(plat.length + 1));
    const parts = base.split('/');
    const last = parts.pop() as string;
    const relRoot = toPosix(path.relative(root, abs));
    if (last.endsWith('+api')) {
      notes.push(`${relRoot}: +api server route, skipped (no screen)`);
      continue;
    }
    if (SPECIAL_FILES.includes(last)) {
      notes.push(`${relRoot}: special file (${last}), not a route`);
      continue;
    }
    if (plat === 'web' || plat === 'android') {
      notes.push(`${relRoot}: ${plat}-only file, ignored for iOS`);
      continue;
    }
    if (last === '_layout') {
      layouts.set(parts.join('/'), relRoot);
      continue;
    }
    const groups = parts.filter((p) => /^\(.*\)$/.test(p));
    const segs = parts.filter((p) => !/^\(.*\)$/.test(p));
    if (last !== 'index') segs.push(last);
    const dynamic = segs.map((s) => DYNAMIC_SEG.exec(s)?.[2]).filter((x): x is string => !!x);
    const route = `/${segs.join('/')}`;
    const key = `${parts.join('/')}/${last}`;
    const rank = plat === 'ios' || plat === 'native' ? 1 : 0;
    const prev = byRoute.get(key);
    if (!prev || rank > prev.platformRank)
      byRoute.set(key, { abs, route, dynamic, groups, dir: parts.join('/'), platformRank: rank });
  }
  const routes = [...byRoute.values()].sort((a, b) => a.route.localeCompare(b.route));
  return { routes, layouts, notes };
}

function nearestLayout(layouts: Map<string, string>, dir: string): string | undefined {
  let d = dir;
  for (;;) {
    const l = layouts.get(d);
    if (l) return l;
    if (d === '') return undefined;
    d = d.includes('/') ? d.slice(0, d.lastIndexOf('/')) : '';
  }
}

function exampleUrl(scheme: string | undefined, route: string, query: string[] = []): string | undefined {
  if (!scheme) return undefined;
  const path = route
    .replace(/\[\[?(?:\.\.\.)?([^\]]+)\]\]?/g, '<$1>')
    .replace(/:([A-Za-z0-9_]+)\??/g, '<$1>')
    .replace(/^\//, '');
  const qs = query.map((k) => `${k.replace(/\?$/, '')}=<${k.replace(/\?$/, '')}>`).join('&');
  return `${scheme}://${path}${qs ? `?${qs}` : ''}`;
}

function findRoutesDir(root: string, expoConfig: Record<string, unknown>): string | undefined {
  const plugins = Array.isArray(expoConfig.plugins) ? expoConfig.plugins : [];
  for (const p of plugins) {
    if (Array.isArray(p) && p[0] === 'expo-router') {
      const custom = asString(asRecord(p[1]).root);
      if (custom && fs.existsSync(path.join(root, custom))) return custom;
    }
  }
  for (const candidate of ['src/app', 'app']) {
    if (fs.existsSync(path.join(root, candidate)) && walk(path.join(root, candidate)).length > 0)
      return candidate;
  }
  return undefined;
}

// ---------------------------------------------------------------------------
// react-navigation
// ---------------------------------------------------------------------------

interface NavScreen {
  name: string;
  /** Component identifier used in `component={...}` or as the first element in a render child. */
  component?: string;
  file: string;
}

const NAVIGATOR_RE =
  /\bcreate(NativeStack|Stack|BottomTab|MaterialTopTab|MaterialBottomTab|Drawer)Navigator\b/g;

/** Finds `<Stack.Screen name="X" component={Y} />` tags. Windows stop at the next Screen tag. */
export function findNavScreens(source: string, file: string): NavScreen[] {
  const text = stripComments(source);
  const starts = [...text.matchAll(/<(\w+)\.Screen\b/g)];
  const out: NavScreen[] = [];
  starts.forEach((m, i) => {
    const from = m.index + m[0].length;
    const to = Math.min(starts[i + 1]?.index ?? text.length, from + 1200);
    const win = text.slice(from, to);
    const name = /\bname\s*=\s*(?:\{\s*)?["'`]([^"'`]+)["'`]/.exec(win)?.[1];
    if (!name) return;
    const comp =
      /\bcomponent\s*=\s*\{\s*([A-Za-z_$][\w$]*)\s*\}/.exec(win)?.[1] ??
      /\bgetComponent\s*=\s*\{[^}]*require\(\s*["']([^"']+)["']/.exec(win)?.[1] ??
      /=>\s*\(?\s*<([A-Z][\w$]*)/.exec(win)?.[1] ??
      /<([A-Z][\w$]*)/.exec(win.slice(win.indexOf('>') + 1))?.[1];
    out.push({ name, component: comp, file });
  });
  return out;
}

type Lit = string | { [k: string]: Lit } | null;

/**
 * Tiny parser for the JS object literal of a react-navigation `linking.config`.
 * Keeps strings and nested objects, skips every other value (functions, numbers, identifiers).
 */
export function parseLiteral(src: string, start: number): { value: Lit; end: number } {
  let i = start;
  const ws = () => {
    for (;;) {
      while (i < src.length && /[\s,]/.test(src[i])) i++;
      if (src.startsWith('//', i)) while (i < src.length && src[i] !== '\n') i++;
      else if (src.startsWith('/*', i)) i = src.indexOf('*/', i) + 2 || src.length;
      else return;
    }
  };
  const str = (): string => {
    const q = src[i++];
    let s = '';
    while (i < src.length && src[i] !== q) {
      if (src[i] === '\\') i++;
      s += src[i++];
    }
    i++;
    return s;
  };
  const skip = () => {
    let depth = 0;
    while (i < src.length) {
      const c = src[i];
      if (c === '"' || c === "'" || c === '`') {
        str();
        continue;
      }
      if ('([{'.includes(c)) depth++;
      else if (')]}'.includes(c)) {
        if (depth === 0) return;
        depth--;
      } else if (c === ',' && depth === 0) return;
      i++;
    }
  };
  const value = (): Lit => {
    ws();
    const c = src[i];
    if (c === '"' || c === "'" || c === '`') return str();
    if (c === '{') {
      i++;
      const obj: { [k: string]: Lit } = {};
      for (;;) {
        ws();
        if (i >= src.length) break;
        if (src[i] === '}') {
          i++;
          break;
        }
        let key: string;
        if (src[i] === '"' || src[i] === "'") key = str();
        else {
          const m = /^[\w$]+/.exec(src.slice(i));
          if (!m) {
            skip();
            if (src[i] === '}') {
              i++;
              break;
            }
            continue;
          }
          key = m[0];
          i += key.length;
        }
        ws();
        if (src[i] !== ':') continue; // shorthand property
        i++;
        obj[key] = value();
      }
      return obj;
    }
    skip();
    return null;
  };
  const v = value();
  return { value: v, end: i };
}

/** Flattens `screens: { A: 'a', B: { path: 'b', screens: { C: 'c' } } }` to `{ A: 'a', B: 'b', C: 'b/c' }`. */
export function flattenLinking(screens: Lit, parent = ''): Record<string, string> {
  const out: Record<string, string> = {};
  if (!screens || typeof screens === 'string') return out;
  for (const [name, v] of Object.entries(screens)) {
    const own =
      typeof v === 'string'
        ? v
        : v && typeof v === 'object' && typeof v.path === 'string'
          ? v.path
          : undefined;
    const full = own === undefined ? parent : [parent, own].filter(Boolean).join('/');
    if (own !== undefined) out[name] = full;
    if (v && typeof v === 'object') Object.assign(out, flattenLinking(v.screens ?? null, full));
  }
  return out;
}

interface ImportBinding {
  spec: string;
}

/** Local name -> import specifier for default, named and namespace imports of one file. */
function importBindings(source: string): Map<string, ImportBinding> {
  const map = new Map<string, ImportBinding>();
  const text = stripComments(source);
  for (const m of text.matchAll(/\bimport\s+(type\s+)?([^'";]*?)\s*from\s*['"]([^'"]+)['"]/g)) {
    if (m[1]) continue;
    const clause = m[2];
    const braces = /\{([^}]*)\}/.exec(clause);
    const def = clause
      .replace(/\{[^}]*\}/, '')
      .replace(/,/g, ' ')
      .trim();
    if (def && !def.startsWith('*')) map.set(def.split(/\s+/)[0], { spec: m[3] });
    if (braces)
      for (const part of braces[1].split(',')) {
        const bits = part.trim().split(/\s+as\s+/);
        const local = (bits[1] ?? bits[0]).trim();
        if (local) map.set(local, { spec: m[3] });
      }
  }
  return map;
}

interface NavScan {
  screens: { screen: NavScreen; entry: string; linkPath?: string }[];
  navigators: string[];
  schemesFromLinking: string[];
}

function scanReactNavigation(root: string, resolver: Resolver): NavScan {
  const files = walk(root).filter((f) => CODE_EXTS.includes(path.extname(f)) && !/\.d\.ts$/.test(f));
  const navScreens: NavScreen[] = [];
  const navigators = new Set<string>();
  let linking: Record<string, string> = {};
  const schemesFromLinking: string[] = [];
  const bindingsByFile = new Map<string, Map<string, ImportBinding>>();
  for (const f of files) {
    const text = readText(f) ?? '';
    if (!/Screen\b|Navigator\b|linking/.test(text)) continue;
    for (const m of text.matchAll(NAVIGATOR_RE))
      navigators.add(m[1].replace(/([a-z])([A-Z])/g, '$1-$2').toLowerCase());
    const found = findNavScreens(text, f);
    if (found.length) {
      navScreens.push(...found);
      bindingsByFile.set(f, importBindings(text));
    }
    const cfg = /\bscreens\s*:\s*\{/.exec(text);
    if (cfg && /linking|prefixes/i.test(text)) {
      const { value } = parseLiteral(text, cfg.index + cfg[0].length - 1);
      linking = { ...linking, ...flattenLinking(value) };
      for (const p of /\bprefixes\s*:\s*\[([^\]]*)\]/
        .exec(text)?.[1]
        .matchAll(/["'`]([A-Za-z][\w+.-]*):\/\//g) ?? [])
        schemesFromLinking.push(p[1]);
    }
  }
  const screens: NavScan['screens'] = [];
  const seen = new Set<string>();
  for (const s of navScreens) {
    if (seen.has(s.name)) continue;
    seen.add(s.name);
    let entry = s.file;
    if (s.component) {
      const spec =
        bindingsByFile.get(s.file)?.get(s.component)?.spec ??
        (s.component.includes('/') ? s.component : undefined);
      if (spec) {
        const res = resolveImport(spec, s.file, resolver);
        if (res.kind === 'file') entry = res.file;
      }
    }
    screens.push({ screen: s, entry, linkPath: linking[s.name] });
  }
  return { screens, navigators: [...navigators].sort(), schemesFromLinking };
}

// ---------------------------------------------------------------------------
// Assembly
// ---------------------------------------------------------------------------

const PERMISSION_PKGS: Record<string, string> = {
  'expo-notifications': 'notification',
  'expo-camera': 'camera',
  'react-native-vision-camera': 'camera',
  'expo-location': 'location',
  'expo-contacts': 'contacts',
  'expo-calendar': 'calendar',
  'expo-media-library': 'photo-library',
  'expo-image-picker': 'photo-library',
  'expo-tracking-transparency': 'tracking',
  'expo-local-authentication': 'Face ID',
};

function hasNativeCode(root: string, pkg: string): boolean {
  const dir = path.join(root, 'node_modules', pkg);
  try {
    if (fs.existsSync(path.join(dir, 'ios'))) return true;
    return fs.readdirSync(dir).some((f) => f.endsWith('.podspec'));
  } catch {
    return false;
  }
}

const cleanVersion = (v: string | undefined): string | undefined => v?.replace(/^[~^>=<\s]+/, '');

function buildModules(
  root: string,
  deps: Record<string, string>,
  usage: Map<string, Set<string>>,
  layoutPkgs: Set<string>,
): ModuleUse[] {
  const names = new Set([...Object.keys(deps)]);
  const mods: ModuleUse[] = [];
  for (const pkg of [...names].sort()) {
    const info = lookupModule(pkg);
    const looksNative = pkg.includes('react-native') || pkg.startsWith('expo-') || hasNativeCode(root, pkg);
    const base = {
      package: pkg,
      version: deps[pkg] ?? '',
      usedBy: [...(usage.get(pkg) ?? [])],
      usedInLayouts: layoutPkgs.has(pkg),
    };
    if (info) {
      mods.push({ ...base, swiftui: info.swiftui, effort: info.effort, note: info.note, status: 'mapped' });
    } else if (looksNative) {
      mods.push({
        ...base,
        swiftui: 'unmapped native module: check by hand',
        effort: 'hard',
        note: 'Not in the curated table; read its README and find the iOS API it wraps.',
        status: 'unmapped-native',
      });
    } else {
      mods.push({
        ...base,
        swiftui: 'JS-only library: port the logic if used',
        effort: 'easy',
        note: 'Pure JavaScript; no native code found.',
        status: 'js-only',
      });
    }
  }
  return mods;
}

function classify(r: RouteInfo): { stage: Stage; reason: string } {
  const rn = new Set(r.rnCore);
  const pk = new Set(r.packages);
  const n = r.components.length;
  const lists = [...pick(rn, LIST_CORE), ...pick(pk, LIST_PKGS)];
  const forms = [...pick(rn, ['TextInput']), ...pick(pk, FORM_PKGS)];
  if (r.needsFixture)
    return {
      stage: 'detail',
      reason: r.dynamic.length
        ? `dynamic route (${r.dynamic.join(', ')}): needs a seed fixture, port after the screen that links to it`
        : `reads query parameter(s) ${r.query.join(', ')}: needs a seed fixture, port after the screen that links to it`,
    };
  if (lists.length) return { stage: 'list', reason: `list screen (${lists.join(', ')}), ${n} components` };
  if (forms.length)
    return {
      stage: 'form',
      reason: `form with ${forms.join(', ')}: keyboard and validation states, ${n} components`,
    };
  return { stage: 'static', reason: `static screen, ${n} components, no inputs or lists: quickest win` };
}

const STAGE_RANK: Record<Stage, number> = { static: 0, form: 1, list: 2, detail: 3 };

/** Static screens with few components first, then forms, lists, and dynamic/detail screens last. */
export function buildPortOrder(routes: RouteInfo[]): PortStep[] {
  return routes
    .map((r) => ({ r, ...classify(r) }))
    .sort(
      (a, b) =>
        STAGE_RANK[a.stage] - STAGE_RANK[b.stage] ||
        a.r.difficulty - b.r.difficulty ||
        a.r.lines - b.r.lines ||
        a.r.route.localeCompare(b.r.route),
    )
    .map(({ r, stage, reason }) => ({
      route: r.route,
      query: r.query.length ? r.query : undefined,
      stage,
      difficulty: r.difficulty,
      lines: r.lines,
      reason,
    }));
}

function hasCustomFonts(
  root: string,
  expoConfig: Record<string, unknown>,
  deps: Record<string, string>,
): boolean {
  const plugins = Array.isArray(expoConfig.plugins) ? expoConfig.plugins : [];
  const inPlugin = plugins.some((p) => Array.isArray(p) && p[0] === 'expo-font');
  if (inPlugin) return true;
  if (!deps['expo-font']) return false;
  return walk(path.join(root, 'assets')).some((f) => /\.(ttf|otf)$/i.test(f));
}

export function scanProject(root: string): Inventory {
  root = path.resolve(root);
  fileCache.clear();
  const pkg = readJson(path.join(root, 'package.json')) ?? {};
  const deps = Object.fromEntries(
    Object.entries(asRecord(pkg.dependencies)).filter((e): e is [string, string] => typeof e[1] === 'string'),
  );
  const meta = readMeta(root, pkg);
  const warnings: string[] = [];
  if (!readJson(path.join(root, 'package.json')))
    warnings.push('no package.json found in the project folder');

  const analyzer = new Analyzer(loadResolver(root));
  const rel = (f: string) => toPosix(path.relative(root, f));
  const scheme = meta.schemes.find((s) => !s.startsWith('exp+')) ?? meta.schemes[0];

  let framework: Framework = 'unknown';
  let routesDir: string | undefined;
  let layouts: string[] = [];
  let notes: string[] = [];
  let navigators: string[] = [];
  const routes: RouteInfo[] = [];
  const layoutPkgs = new Set<string>();

  interface Pending {
    route: string;
    entry: string;
    dynamic: string[];
    extra: Partial<RouteInfo>;
  }
  const pending: Pending[] = [];

  /** Reaches every screen, then scores each one on the files that are not shared by most screens. */
  const buildRoutes = (items: Pending[]): RouteInfo[] => {
    const reaches = items.map((p) => analyzer.reach(p.entry));
    const counts = new Map<string, number>();
    for (const r of reaches) for (const f of r.files) counts.set(f, (counts.get(f) ?? 0) + 1);
    const sharedMin = Math.ceil(items.length * 0.6);
    const isShared = (f: string) => items.length >= 3 && (counts.get(f) ?? 0) >= sharedMin;
    return items.map((p, i) => {
      const reach = reaches[i];
      const own = reach.files.filter((f) => f === p.entry || !isShared(f));
      const packages = new Set<string>();
      const rnCore = new Set<string>();
      let ownLines = 0;
      for (const f of own) {
        const facts = reach.byFile.get(f);
        for (const x of facts?.packages ?? []) packages.add(x);
        for (const x of facts?.rnCore ?? []) rnCore.add(x);
        ownLines += facts?.lines ?? 0;
      }
      const score = scoreDifficulty({
        packages,
        rnCore,
        files: own,
        lines: ownLines,
        dynamic: p.dynamic.length > 0,
      });
      return {
        route: p.route,
        file: rel(p.entry),
        dynamic: p.dynamic,
        query: [...reach.query].sort(),
        needsFixture: p.dynamic.length > 0 || [...reach.query].some((k) => !k.endsWith('?')),
        exampleUrl: exampleUrl(scheme, p.route, [...reach.query]),
        deepLinkable: true,
        components: reach.files
          .filter((f) => f !== p.entry)
          .map(rel)
          .sort(),
        packages: [...reach.packages].sort(),
        rnCore: [...reach.rnCore].sort(),
        lines: reach.lines,
        difficulty: score.difficulty,
        difficultyReasons: score.reasons,
        ...p.extra,
      };
    });
  };

  const appDir = 'expo-router' in deps ? findRoutesDir(root, meta.expoConfig) : undefined;
  if (appDir) {
    framework = 'expo-router';
    routesDir = appDir;
    const walked = walkExpoRouter(root, path.join(root, appDir));
    notes = walked.notes;
    layouts = [...walked.layouts.values()].sort();
    for (const l of layouts) for (const p of analyzer.reach(path.join(root, l)).packages) layoutPkgs.add(p);
    const seen = new Map<string, string>();
    for (const f of walked.routes) {
      const dup = seen.get(f.route);
      if (dup)
        warnings.push(`route ${f.route} is defined twice (${dup} and ${rel(f.abs)}); check the route groups`);
      else seen.set(f.route, rel(f.abs));
      pending.push({
        route: f.route,
        entry: f.abs,
        dynamic: f.dynamic,
        extra: {
          layout: nearestLayout(walked.layouts, f.dir),
          group: f.groups.length ? f.groups.join('/') : undefined,
        },
      });
    }
  }

  if (framework === 'unknown' && Object.keys(deps).some((d) => d.startsWith('@react-navigation/'))) {
    const nav = scanReactNavigation(root, analyzer.resolver);
    if (nav.screens.length) {
      framework = 'react-navigation';
      navigators = nav.navigators;
      for (const s of nav.schemesFromLinking) if (!meta.schemes.includes(s)) meta.schemes.push(s);
      for (const { screen, entry, linkPath } of nav.screens) {
        const linked = linkPath !== undefined;
        const route = linked ? `/${linkPath}` : `/${screen.name}`;
        const dynamic = [...route.matchAll(/:([A-Za-z0-9_]+)/g)].map((m) => m[1]);
        pending.push({ route, entry, dynamic, extra: { screenName: screen.name, deepLinkable: linked } });
        if (!linked)
          warnings.push(
            `screen ${screen.name} has no \`linking\` path: open it with a Maestro flow, not a deep link`,
          );
      }
      if (!nav.screens.some((s) => s.linkPath !== undefined))
        warnings.push('no `linking` config found: deep links cannot open specific screens');
    }
  }

  routes.push(...buildRoutes(pending));

  // Which routes use which packages.
  const usage = new Map<string, Set<string>>();
  const rnCoreAll = new Set<string>();
  for (const r of routes) {
    for (const p of r.packages) {
      if (!usage.has(p)) usage.set(p, new Set());
      usage.get(p)?.add(r.route);
    }
    for (const n of r.rnCore) rnCoreAll.add(n);
  }

  const modules = buildModules(root, deps, usage, layoutPkgs);

  if (framework === 'unknown')
    warnings.push(
      'no expo-router app folder or react-navigation screens found: add routes to rewrite-anything.config.json by hand',
    );
  if (routes.some((r) => r.needsFixture))
    warnings.push(
      'dynamic routes need a seed fixture: the same record must exist in both apps (see `seed` in the config)',
    );
  if (deps['expo-dev-client'])
    warnings.push(
      'expo-dev-client is installed: build the original in Release so the dev launcher does not appear in captures',
    );
  if (hasCustomFonts(root, meta.expoConfig, deps))
    warnings.push(
      'custom fonts present: bundle the font files into the native target and list them in Info.plist (UIAppFonts)',
    );
  if (meta.schemes.length === 0)
    warnings.push('no URL scheme found: deep links are impossible, drive screens with Maestro flows instead');
  if (!meta.bundleId)
    warnings.push('no iOS bundle identifier found (app.json expo.ios.bundleIdentifier or Info.plist)');
  const perms = [
    ...new Set(
      Object.keys(deps)
        .filter((d) => PERMISSION_PKGS[d])
        .map((d) => PERMISSION_PKGS[d]),
    ),
  ];
  if (perms.length)
    warnings.push(
      `system permission prompts may cover screens (${perms.join(', ')}): pre-grant with \`xcrun simctl privacy\``,
    );
  for (const m of modules)
    if (m.status === 'unmapped-native') warnings.push(`unmapped native module ${m.package}: check by hand`);

  return {
    root,
    name: meta.name,
    framework,
    expoSdk: cleanVersion(deps.expo),
    reactNative: cleanVersion(deps['react-native']),
    bundleId: meta.bundleId,
    schemes: meta.schemes,
    routesDir,
    routes,
    layouts,
    notes,
    navigators,
    rnCoreUsage: [...rnCoreAll].sort(),
    modules,
    portOrder: buildPortOrder(routes),
    warnings,
  };
}

// ---------------------------------------------------------------------------
// Starter config
// ---------------------------------------------------------------------------

const PLACEHOLDER_ID = 'REPLACE_ID';

/** `/habit/[id]` and `/user/:id` -> `/habit/REPLACE_ID`, `/user/REPLACE_ID`. */
function fillPlaceholders(route: string): string {
  return route
    .replace(/\[\[?(?:\.\.\.)?[^\]]+\]\]?/g, PLACEHOLDER_ID)
    .replace(/:[A-Za-z0-9_]+\??/g, PLACEHOLDER_ID);
}

/** Screen id for the config: `home` for `/`, otherwise the static segments (`/habit/[id]` -> `habit`). */
export function screenSlug(route: string): string {
  if (route === '/') return 'home';
  const parts = route.split('/').filter(Boolean);
  const isDyn = (p: string) => p.startsWith('[') || p.startsWith(':');
  const staticParts = parts.filter((p) => !isDyn(p));
  const use = staticParts.length
    ? staticParts
    : parts.map((p) => p.replace(/[[\].:?]/g, '').replace(/^\.\.\./, ''));
  return (
    use
      .join('-')
      .toLowerCase()
      .replace(/[^a-z0-9_-]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'screen'
  );
}

export function starterConfig(
  inv: Inventory,
  projectDir: string,
  configDir: string,
): Record<string, unknown> {
  const bundleId = inv.bundleId ?? '<TODO: iOS bundle id>';
  const appName = inv.name.replace(/[^A-Za-z0-9]+/g, '') || 'App';
  const scheme = inv.schemes.find((s) => !s.startsWith('exp+')) ?? inv.schemes[0] ?? '<TODO: URL scheme>';
  const used = new Map<string, number>();
  const screens = inv.portOrder.map((step) => {
    let name = screenSlug(step.route);
    const n = (used.get(name) ?? 0) + 1;
    used.set(name, n);
    if (n > 1) name = `${name}-${n}`;
    const query = (step.query ?? []).map((k) => `${k.replace(/\?$/, '')}=${PLACEHOLDER_ID}`).join('&');
    const screen: Record<string, unknown> = {
      name,
      route: fillPlaceholders(step.route) + (query ? `?${query}` : ''),
    };
    if (/\[|:/.test(step.route) || query)
      screen.note = `needs a seed: replace ${PLACEHOLDER_ID} with an id that exists in both apps`;
    return screen;
  });
  return {
    device: 'iPhone 16',
    appearance: 'light',
    original: {
      bundleId,
      scheme,
      project: toPosix(path.relative(configDir, projectDir)) || '.',
      app: '<TODO: path to Release-iphonesimulator/<App>.app>',
    },
    native: {
      bundleId: `${bundleId}.native`,
      app: `build/${appName}Native.app`,
      build: './build.sh',
      routeMode: 'launch-arg',
    },
    screens,
    flats: 'auto',
  };
}

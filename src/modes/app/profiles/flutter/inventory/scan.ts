import fs from 'node:fs';
import path from 'node:path';
import { parse as parseYaml } from 'yaml';

import { type Effort, lookupModule } from './modules.js';

// ---------------------------------------------------------------------------
// Types (the Flutter counterpart of rn-expo/inventory/scan.ts; the shape is internal, not a public contract)
// ---------------------------------------------------------------------------

export type Router = 'go_router' | 'auto_route' | 'beamer' | 'named-routes' | 'navigator' | 'unknown';
export type RouteSource = 'go_router' | 'auto_route' | 'named' | 'generate' | 'class';

export interface FlutterRoute {
  /** URL-style path (`/habit/:id`); for `class` routes the widget name. */
  route: string;
  widget?: string;
  /** File that declares the widget, relative to the project root. */
  file?: string;
  source: RouteSource;
  /** Path parameters (`id`). */
  dynamic: string[];
  /** True when the screen needs seed data (a real id) to render. */
  needsFixture: boolean;
  /** Local Dart files reached through imports, excluding the entry file. */
  components: string[];
  /** pub.dev packages reached through imports of the reached files. */
  packages: string[];
  /** Platform channels (`MethodChannel`, `EventChannel`) in the reached files. */
  platformChannels: number;
  /** `CustomPaint` / `CustomPainter` uses: drawn, not composed, so they must be compared by pixels. */
  customPaint: number;
  /** `AndroidView`, `UiKitView`, `HtmlElementView`: hosted native views. */
  platformViews: number;
  lines: number;
  difficulty: number;
  difficultyReasons: string[];
}

export interface FlutterModuleUse {
  package: string;
  version: string;
  expo: string;
  effort: Effort;
  note: string;
  /** mapped = native plugin with a counterpart; dart-only = plain Dart with a counterpart; sdk; unmapped = not in the table. */
  status: 'mapped' | 'dart-only' | 'sdk' | 'unmapped';
  /** Routes that reach the package; empty means it is only in pubspec.yaml. */
  usedBy: string[];
}

export interface PortStep {
  route: string;
  difficulty: number;
  lines: number;
  reason: string;
}

export interface FlutterInventory {
  root: string;
  name: string;
  framework: 'flutter';
  flutterSdk?: string;
  dartSdk?: string;
  /** Android `applicationId` read from `android/app/build.gradle(.kts)`. */
  applicationId?: string;
  router: Router;
  routes: FlutterRoute[];
  /** Declared dependencies other than the SDK. */
  modules: FlutterModuleUse[];
  /** Navigation and state packages found in pubspec.yaml. */
  navigators: string[];
  stateManagement: string[];
  /** Channels declared in Dart: name and file. */
  platformChannels: { name: string; file: string }[];
  dartFiles: number;
  portOrder: PortStep[];
  warnings: string[];
}

// ---------------------------------------------------------------------------
// File helpers
// ---------------------------------------------------------------------------

const SKIP = new Set([
  '.dart_tool',
  'build',
  '.git',
  'node_modules',
  'ios',
  'android',
  'macos',
  'linux',
  'windows',
  'web',
]);
const toPosix = (p: string): string => p.split(path.sep).join('/');
const GENERATED = /\.(g|freezed|gr|config|mocks)\.dart$/;

function read(file: string): string | undefined {
  try {
    return fs.readFileSync(file, 'utf8');
  } catch {
    return undefined;
  }
}

function dartFiles(root: string): string[] {
  const out: string[] = [];
  const stack = [path.join(root, 'lib')];
  while (stack.length && out.length < 8000) {
    const dir = stack.pop() as string;
    let entries: fs.Dirent[];
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const e of entries) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) {
        if (!SKIP.has(e.name) && !e.name.startsWith('.')) stack.push(p);
      } else if (e.name.endsWith('.dart') && !GENERATED.test(e.name))
        out.push(toPosix(path.relative(root, p)));
    }
  }
  return out.sort();
}

/** Removes `//` and block comments (string-aware enough for Dart source). */
export function stripComments(src: string): string {
  let out = '';
  let i = 0;
  while (i < src.length) {
    const c = src[i];
    const n = src[i + 1];
    if (c === '/' && n === '/') {
      while (i < src.length && src[i] !== '\n') i++;
    } else if (c === '/' && n === '*') {
      i += 2;
      while (i < src.length && !(src[i] === '*' && src[i + 1] === '/')) i++;
      i += 2;
    } else if (c === "'" || c === '"') {
      const q = c;
      const triple = src.startsWith(q.repeat(3), i);
      const end = triple ? q.repeat(3) : q;
      out += end;
      i += end.length;
      while (i < src.length && !src.startsWith(end, i)) {
        if (src[i] === '\\') {
          out += src[i++];
        }
        out += src[i++] ?? '';
      }
      out += end;
      i += end.length;
    } else {
      out += c;
      i++;
    }
  }
  return out;
}

/** Index of the `)` that closes the `(` at `open`, skipping strings; -1 when unbalanced. */
function closeParen(src: string, open: number): number {
  let depth = 0;
  for (let i = open; i < src.length; i++) {
    const c = src[i];
    if (c === "'" || c === '"') {
      const q = c;
      i++;
      while (i < src.length && src[i] !== q) {
        if (src[i] === '\\') i++;
        i++;
      }
    } else if (c === '(') depth++;
    else if (c === ')' && --depth === 0) return i;
  }
  return -1;
}

// ---------------------------------------------------------------------------
// pubspec
// ---------------------------------------------------------------------------

interface Pubspec {
  name: string;
  dependencies: Record<string, string>;
  devDependencies: Record<string, string>;
  flutterSdk?: string;
  dartSdk?: string;
}

const clean = (v: unknown): string =>
  typeof v === 'string' ? v.replace(/^[\s^~>=<]+/, '').split(/[\s<]/)[0] : '*';

export function readPubspec(root: string): Pubspec {
  const text = read(path.join(root, 'pubspec.yaml'));
  if (!text) throw new Error(`no pubspec.yaml in ${root}`);
  const y = (parseYaml(text) ?? {}) as Record<string, unknown>;
  const deps = (v: unknown): Record<string, string> => {
    const o: Record<string, string> = {};
    for (const [k, val] of Object.entries((v ?? {}) as Record<string, unknown>)) {
      o[k] =
        typeof val === 'string'
          ? clean(val)
          : val && typeof val === 'object' && 'sdk' in val
            ? 'sdk'
            : 'git/path';
    }
    return o;
  };
  const env = (y.environment ?? {}) as Record<string, unknown>;
  return {
    name: typeof y.name === 'string' ? y.name : path.basename(root),
    dependencies: deps(y.dependencies),
    devDependencies: deps(y.dev_dependencies),
    flutterSdk: typeof env.flutter === 'string' ? clean(env.flutter) : undefined,
    dartSdk: typeof env.sdk === 'string' ? clean(env.sdk) : undefined,
  };
}

function applicationId(root: string): string | undefined {
  for (const f of ['android/app/build.gradle.kts', 'android/app/build.gradle']) {
    const t = read(path.join(root, f));
    const m = t && /applicationId\s*(?:=\s*)?["']([\w.]+)["']/.exec(t);
    if (m) return m[1];
  }
  return undefined;
}

// ---------------------------------------------------------------------------
// Widgets and routes
// ---------------------------------------------------------------------------

const WIDGET_BASES =
  'StatelessWidget|StatefulWidget|ConsumerWidget|ConsumerStatefulWidget|HookWidget|HookConsumerWidget|StatefulHookConsumerWidget|GetView|GetWidget|StatelessHookWidget';
const CLASS_RE = new RegExp(`^\\s*(?:abstract\\s+)?class\\s+(\\w+)\\s+extends\\s+(${WIDGET_BASES})\\b`, 'gm');

interface Src {
  file: string;
  text: string;
}

/** The first constructor call of a known widget in `text` (the screen a route builds). */
function widgetIn(text: string, widgets: Map<string, string>): string | undefined {
  const re = /\b(?:const\s+|new\s+)?([A-Z]\w*)\s*\(/g;
  let m: RegExpExecArray | null = re.exec(text);
  while (m) {
    if (widgets.has(m[1])) return m[1];
    m = re.exec(text);
  }
  return undefined;
}

const params = (p: string): string[] => [...p.matchAll(/:(\w+)/g)].map((m) => m[1]);
const join = (parent: string, child: string): string =>
  child.startsWith('/') ? child : `${parent.replace(/\/$/, '')}/${child}`.replace(/^\/?/, '/');

interface Found {
  route: string;
  widget?: string;
  source: RouteSource;
}

/** go_router: nested `GoRoute(path: ..., builder: ... Screen())` with relative child paths. */
function goRoutes(text: string, widgets: Map<string, string>, parent: string): Found[] {
  const out: Found[] = [];
  const re = /\bGoRoute\s*\(/g;
  let m: RegExpExecArray | null = re.exec(text);
  while (m) {
    const open = m.index + m[0].length - 1;
    const close = closeParen(text, open);
    if (close < 0) break;
    const args = text.slice(open + 1, close);
    const p = /\bpath\s*:\s*['"]([^'"]*)['"]/.exec(args)?.[1] ?? '/';
    const full = parent === '' && !p.startsWith('/') ? `/${p}` : join(parent || '/', p);
    // children first: remove them from the text used to find this route's own widget
    const childAt = args.search(/\broutes\s*:/);
    const own = childAt >= 0 ? args.slice(0, childAt) : args;
    out.push({ route: full === '' ? '/' : full, widget: widgetIn(own, widgets), source: 'go_router' });
    if (childAt >= 0) out.push(...goRoutes(args.slice(childAt), widgets, full));
    re.lastIndex = close + 1;
    m = re.exec(text);
  }
  return out;
}

/** `routes: { '/x': (context) => Screen() }`, `case '/x': ... Screen()` and `static const routeName = '/x'`. */
function namedRoutes(text: string, widgets: Map<string, string>): Found[] {
  const out: Found[] = [];
  for (const m of text.matchAll(
    /['"](\/[\w/:-]*)['"]\s*:\s*\(\s*\w*\s*(?:,\s*\w+\s*)?\)\s*(?:=>|\{)([\s\S]*?)(?=['"]\/[\w/:-]*['"]\s*:|\}\s*[,;)]|$)/g,
  )) {
    out.push({ route: m[1], widget: widgetIn(m[2], widgets), source: 'named' });
  }
  for (const m of text.matchAll(
    /\bcase\s+['"](\/[\w/:-]*)['"]\s*:([\s\S]*?)(?=\bcase\s+['"]|\bdefault\s*:|$)/g,
  )) {
    out.push({ route: m[1], widget: widgetIn(m[2], widgets), source: 'generate' });
  }
  return out;
}

/** auto_route: `AutoRoute(page: HomeRoute.page, path: '/home')`; the widget is `Home` + Page/Screen. */
function autoRoutes(text: string, widgets: Map<string, string>): Found[] {
  const out: Found[] = [];
  for (const m of text.matchAll(/\bAutoRoute\s*\(([^)]*)\)/g)) {
    const page = /page\s*:\s*(\w+?)Route\.page/.exec(m[1])?.[1];
    if (!page) continue;
    const widget = [`${page}Page`, `${page}Screen`, page, `${page}View`].find((w) => widgets.has(w));
    const p =
      /path\s*:\s*['"]([^'"]*)['"]/.exec(m[1])?.[1] ?? `/${page.replace(/^./, (c) => c.toLowerCase())}`;
    out.push({ route: p, widget, source: 'auto_route' });
  }
  return out;
}

// ---------------------------------------------------------------------------
// Reach: what a screen pulls in
// ---------------------------------------------------------------------------

interface Reach {
  files: string[];
  packages: Set<string>;
  channels: number;
  customPaint: number;
  platformViews: number;
  lines: number;
}

function reach(
  entry: string,
  root: string,
  pkgName: string,
  deps: Set<string>,
  cache: Map<string, Src | null>,
): Reach {
  const r: Reach = {
    files: [],
    packages: new Set(),
    channels: 0,
    customPaint: 0,
    platformViews: 0,
    lines: 0,
  };
  const seen = new Set<string>();
  const queue: [string, number][] = [[entry, 0]];
  while (queue.length) {
    const [file, depth] = queue.shift() as [string, number];
    if (seen.has(file)) continue;
    seen.add(file);
    let src = cache.get(file);
    if (src === undefined) {
      const t = read(path.join(root, file));
      src = t === undefined ? null : { file, text: stripComments(t) };
      cache.set(file, src);
    }
    if (!src) continue;
    if (file !== entry) r.files.push(file);
    r.lines += src.text.split('\n').filter((l) => l.trim()).length;
    r.channels += (src.text.match(/\b(?:Method|Event|BasicMessage)Channel\s*\(/g) ?? []).length;
    r.customPaint += (src.text.match(/\bCustomPaint\s*\(|extends\s+CustomPainter\b/g) ?? []).length;
    r.platformViews += (
      src.text.match(/\b(?:AndroidView|UiKitView|HtmlElementView|PlatformViewLink)\s*\(/g) ?? []
    ).length;
    for (const m of src.text.matchAll(/^\s*(?:import|export)\s+['"]([^'"]+)['"]/gm)) {
      const spec = m[1];
      if (spec.startsWith('dart:')) continue;
      if (spec.startsWith('package:')) {
        const [pkg, ...rest] = spec.slice('package:'.length).split('/');
        if (pkg === pkgName) {
          if (depth < 3) queue.push([toPosix(path.join('lib', ...rest)), depth + 1]);
        } else if (deps.has(pkg)) r.packages.add(pkg);
      } else if (depth < 3) {
        queue.push([toPosix(path.normalize(path.join(path.dirname(file), spec))), depth + 1]);
      }
    }
  }
  return r;
}

const HARD_PACKAGE =
  /^(?:camera|google_maps_flutter|flutter_map|rive|flame|firebase_.*|cloud_firestore|in_app_purchase|workmanager)$/;

function difficulty(r: Reach, dynamic: string[]): { difficulty: number; reasons: string[] } {
  const reasons: string[] = [];
  let points = 0;
  if (r.lines > 900) {
    points += 3;
    reasons.push(`${r.lines} lines reached`);
  } else if (r.lines > 400) {
    points += 2;
    reasons.push(`${r.lines} lines reached`);
  } else if (r.lines > 150) points += 1;
  if (r.customPaint) {
    points += 2;
    reasons.push(`${r.customPaint} custom paint use(s): drawn, compare by pixels`);
  }
  if (r.platformViews) {
    points += 2;
    reasons.push('hosts a native view');
  }
  if (r.channels) {
    points += 1;
    reasons.push(`${r.channels} platform channel(s) need a native module`);
  }
  const hard = [...r.packages].filter((p) => HARD_PACKAGE.test(p));
  if (hard.length) {
    points += Math.min(2, hard.length);
    reasons.push(`uses ${hard.join(', ')}`);
  }
  if (dynamic.length) reasons.push(`needs a fixture for ${dynamic.join(', ')}`);
  return { difficulty: Math.min(5, 1 + Math.round(points * 0.6)), reasons };
}

// ---------------------------------------------------------------------------
// Scan
// ---------------------------------------------------------------------------

const NAVIGATION_PKGS = ['go_router', 'auto_route', 'beamer', 'routemaster', 'fluro', 'get'];
const STATE_PKGS = [
  'provider',
  'riverpod',
  'flutter_riverpod',
  'hooks_riverpod',
  'flutter_bloc',
  'bloc',
  'get',
  'mobx',
  'flutter_mobx',
  'redux',
  'flutter_redux',
  'signals',
  'get_it',
  'stacked',
];

export function scanFlutter(rootDir: string): FlutterInventory {
  const root = path.resolve(rootDir);
  const pub = readPubspec(root);
  const warnings: string[] = [];
  const files = dartFiles(root);
  if (files.length === 0) warnings.push('No Dart files under lib/: is this the folder with pubspec.yaml?');
  const cache = new Map<string, Src | null>();
  const sources: Src[] = [];
  for (const f of files) {
    const t = read(path.join(root, f));
    if (t === undefined) continue;
    const src = { file: f, text: stripComments(t) };
    cache.set(f, src);
    sources.push(src);
  }

  const widgets = new Map<string, string>();
  for (const s of sources) for (const m of s.text.matchAll(CLASS_RE)) widgets.set(m[1], s.file);

  const found: (Found & { declaredIn: string })[] = [];
  for (const s of sources) {
    for (const f of [
      ...goRoutes(s.text, widgets, ''),
      ...autoRoutes(s.text, widgets),
      ...namedRoutes(s.text, widgets),
    ])
      found.push({ ...f, declaredIn: s.file });
  }
  // `static const routeName = '/x'` inside a widget class
  for (const s of sources) {
    for (const m of s.text.matchAll(
      /class\s+(\w+)\s+extends\s+\w+[^{]*\{[\s\S]*?static\s+const\s+(?:String\s+)?(?:routeName|route|path|routePath)\s*=\s*['"](\/[^'"]*)['"]/g,
    )) {
      if (widgets.has(m[1]) && !found.some((f) => f.route === m[2]))
        found.push({ route: m[2], widget: m[1], source: 'named', declaredIn: s.file });
    }
  }

  let router: Router = 'unknown';
  const allDeps = { ...pub.dependencies, ...pub.devDependencies };
  const goRouter = found.some((f) => f.source === 'go_router');
  if (goRouter || 'go_router' in allDeps) router = 'go_router';
  else if ('auto_route' in allDeps) router = 'auto_route';
  else if ('beamer' in allDeps) router = 'beamer';
  else if (found.some((f) => f.source === 'named' || f.source === 'generate')) router = 'named-routes';
  else if (
    sources.some((s) => /\bNavigator\s*\.\s*(?:of\s*\([^)]*\)\s*\.\s*)?(?:push|pushNamed)/.test(s.text))
  )
    router = 'navigator';

  // routes: prefer router declarations; fall back to screen-like widget classes
  const byKey = new Map<string, Found & { declaredIn: string }>();
  for (const f of found) {
    const k = f.widget ?? f.route;
    if (!byKey.has(k) || (byKey.get(k)?.route === '/' && f.route !== '/' && f.source === 'go_router'))
      byKey.set(k, f);
  }
  let entries = [...byKey.values()].filter((f) => f.widget || f.route);
  if (entries.length === 0) {
    const loose = new Map(widgets);
    for (const s of sources)
      for (const m of s.text.matchAll(/^\s*class\s+(\w+(?:Screen|Page|View))\b/gm))
        if (!loose.has(m[1])) loose.set(m[1], s.file);
    for (const [w, f] of loose) if (!widgets.has(w)) widgets.set(w, f);
    entries = [...loose.keys()]
      .filter((w) => /(?:Screen|Page|View)$/.test(w) && !w.startsWith('_'))
      .map((w) => ({
        route: w,
        widget: w,
        source: 'class' as RouteSource,
        declaredIn: loose.get(w) as string,
      }));
    if (entries.length)
      warnings.push('No router declarations found: screens are the widgets named *Screen, *Page or *View.');
  }

  const depNames = new Set(Object.keys(pub.dependencies).filter((d) => pub.dependencies[d] !== 'sdk'));
  const routes: FlutterRoute[] = entries.map((f) => {
    const file = f.widget ? widgets.get(f.widget) : undefined;
    const r = file
      ? reach(file, root, pub.name, depNames, cache)
      : { files: [], packages: new Set<string>(), channels: 0, customPaint: 0, platformViews: 0, lines: 0 };
    const dynamic = params(f.route);
    const d = difficulty(r, dynamic);
    return {
      route: f.route,
      widget: f.widget,
      file,
      source: f.source,
      dynamic,
      needsFixture: dynamic.length > 0,
      components: r.files,
      packages: [...r.packages].sort(),
      platformChannels: r.channels,
      customPaint: r.customPaint,
      platformViews: r.platformViews,
      lines: r.lines,
      difficulty: d.difficulty,
      difficultyReasons: d.reasons,
    };
  });
  routes.sort((a, b) => a.route.localeCompare(b.route));

  const modules: FlutterModuleUse[] = Object.entries(pub.dependencies).map(([name, version]) => {
    const info = lookupModule(name);
    const usedBy = routes.filter((r) => r.packages.includes(name)).map((r) => r.route);
    if (version === 'sdk' && !info) {
      return {
        package: name,
        version,
        expo: '-',
        effort: 'drop' as Effort,
        note: 'Flutter SDK package.',
        status: 'sdk' as const,
        usedBy,
      };
    }
    if (!info) {
      return {
        package: name,
        version,
        expo: 'no mapping yet: check by hand',
        effort: 'medium' as Effort,
        note: 'Not in the module table. Look at its pub.dev page for a platform plugin (android/ios folders).',
        status: 'unmapped' as const,
        usedBy,
      };
    }
    return {
      package: name,
      version,
      expo: info.expo,
      effort: info.effort,
      note: info.note,
      status:
        info.effort === 'drop'
          ? ('sdk' as const)
          : info.native
            ? ('mapped' as const)
            : ('dart-only' as const),
      usedBy,
    };
  });

  const channels: { name: string; file: string }[] = [];
  for (const s of sources) {
    for (const m of s.text.matchAll(/\b(?:Method|Event|BasicMessage)Channel\s*\(\s*['"]([^'"]+)['"]/g))
      channels.push({ name: m[1], file: s.file });
  }

  const portOrder: PortStep[] = [...routes]
    .sort((a, b) => a.difficulty - b.difficulty || a.lines - b.lines || a.route.localeCompare(b.route))
    .map((r) => ({
      route: r.route,
      difficulty: r.difficulty,
      lines: r.lines,
      reason: r.difficultyReasons[0] ?? (r.lines < 150 ? 'small, no risky parts' : 'plain widgets'),
    }));

  if (channels.length)
    warnings.push(`${channels.length} platform channel(s): each needs an Expo module or a config plugin.`);
  if (routes.some((r) => r.customPaint))
    warnings.push('CustomPaint screens are drawn, not composed: compare them by pixels, not by layout.');

  return {
    root,
    name: pub.name,
    framework: 'flutter',
    flutterSdk: pub.flutterSdk,
    dartSdk: pub.dartSdk,
    applicationId: applicationId(root),
    router,
    routes,
    modules,
    navigators: NAVIGATION_PKGS.filter((p) => p in pub.dependencies),
    stateManagement: STATE_PKGS.filter((p) => p in pub.dependencies),
    platformChannels: channels,
    dartFiles: files.length,
    portOrder,
    warnings,
  };
}

const placeholder = (route: string): string =>
  route.replace(/:(\w+)/g, '<TODO: an id that exists in both apps>');

/** A starter `rewrite-anything.config.json` for a Flutter original on Android (the other side is up to the pack). */
export function starterConfig(
  inv: FlutterInventory,
  projectDir: string,
  configDir: string,
): Record<string, unknown> {
  const pkg = inv.applicationId ?? '<TODO: Android applicationId>';
  const used = new Map<string, number>();
  const screens = inv.portOrder.map((s) => {
    let name =
      s.route
        .replace(/[^A-Za-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')
        .toLowerCase() || 'home';
    const n = (used.get(name) ?? 0) + 1;
    used.set(name, n);
    if (n > 1) name = `${name}-${n}`;
    const screen: Record<string, unknown> = { name, route: placeholder(s.route) };
    if (/:/.test(s.route))
      screen.note = 'needs a seed: replace the placeholder with an id that exists in both apps';
    return screen;
  });
  return {
    platform: 'android',
    // biome-ignore lint/suspicious/noTemplateCurlyInString: a config placeholder, expanded by `rwa`
    device: '${ANDROID_SERIAL}',
    appearance: 'light',
    original: {
      bundleId: pkg,
      scheme: '<TODO: URL scheme, or leave empty and pass the route as an intent extra in MainActivity>',
      project: toPosix(path.relative(configDir, projectDir)) || '.',
      app: 'build/app/outputs/flutter-apk/app-release.apk',
      build: 'flutter build apk --release --target-platform android-arm64',
    },
    native: {
      bundleId: `${pkg}.port`,
      app: '<TODO: path to the ported app APK>',
      build: './build.sh',
      routeMode: 'launch-arg',
    },
    screens,
    flats: 'auto',
  };
}

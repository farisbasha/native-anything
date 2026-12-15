import fs from 'node:fs';
import path from 'node:path';

export type SourceKind =
  | 'expo'
  | 'react-native'
  | 'next'
  | 'react-web'
  | 'vue'
  | 'angular'
  | 'svelte'
  | 'nestjs'
  | 'express'
  | 'flutter'
  | 'laravel'
  | 'django'
  | 'flask'
  | 'fastapi'
  | 'rails'
  | 'unknown';

export interface Detection {
  kind: SourceKind;
  label: string;
  /** Id used by packs (`from.framework`); packs that start here are recommended. */
  frameworkId?: string;
  /** Folder the project was found in, relative to the assessed folder ('.' for the folder itself). */
  dir: string;
  versions: string[];
  evidence: string[];
}

export const SKIP_DIRS = new Set([
  'node_modules',
  'vendor',
  '.git',
  'build',
  'dist',
  'Pods',
  'android',
  'ios',
  '.next',
  '.nuxt',
  '.expo',
  '.dart_tool',
  '.gradle',
  'venv',
  '.venv',
  'env',
  '__pycache__',
  'coverage',
  'storage',
  'bootstrap',
  'target',
]);

export function readText(file: string, max = 1_000_000): string | undefined {
  try {
    const st = fs.statSync(file);
    if (!st.isFile() || st.size > max) return undefined;
    return fs.readFileSync(file, 'utf8');
  } catch {
    return undefined;
  }
}

export function readJson(file: string): Record<string, unknown> | undefined {
  const t = readText(file);
  if (!t) return undefined;
  try {
    const j = JSON.parse(t);
    return j && typeof j === 'object' && !Array.isArray(j) ? (j as Record<string, unknown>) : undefined;
  } catch {
    return undefined;
  }
}

const rec = (v: unknown): Record<string, string> =>
  v && typeof v === 'object'
    ? Object.fromEntries(
        Object.entries(v as object).filter((e): e is [string, string] => typeof e[1] === 'string'),
      )
    : {};

const clean = (v: string | undefined): string | undefined =>
  v?.replace(/^[~^>=<\s]+/, '').trim() || undefined;

const LABELS: Record<SourceKind, string> = {
  expo: 'Expo / React Native',
  'react-native': 'React Native',
  next: 'Next.js',
  'react-web': 'React (web)',
  vue: 'Vue',
  angular: 'Angular',
  svelte: 'Svelte',
  nestjs: 'NestJS',
  express: 'Express',
  flutter: 'Flutter',
  laravel: 'Laravel',
  django: 'Django',
  flask: 'Flask',
  fastapi: 'FastAPI',
  rails: 'Ruby on Rails',
  unknown: 'Unknown',
};

const FRAMEWORK_ID: Partial<Record<SourceKind, string>> = {
  expo: 'react-native-expo',
  'react-native': 'react-native-expo',
  next: 'react-web',
  'react-web': 'react-web',
  vue: 'vue',
  angular: 'angular',
  svelte: 'svelte',
  nestjs: 'nestjs',
  express: 'express',
  flutter: 'flutter',
  laravel: 'laravel',
  django: 'django',
  flask: 'flask',
  fastapi: 'fastapi',
  rails: 'rails',
};

/** Lower comes first when a folder holds several projects (a monorepo). */
const RANK: SourceKind[] = [
  'expo',
  'react-native',
  'next',
  'react-web',
  'flutter',
  'laravel',
  'django',
  'rails',
  'vue',
  'angular',
  'svelte',
  'nestjs',
  'express',
  'flask',
  'fastapi',
  'unknown',
];

const make = (
  kind: SourceKind,
  dir: string,
  versions: (string | undefined)[],
  evidence: string[],
): Detection => ({
  kind,
  label: LABELS[kind],
  frameworkId: FRAMEWORK_ID[kind],
  dir,
  versions: versions.filter((v): v is string => !!v),
  evidence,
});

/** Looks at the manifest files of one folder. Never runs anything. */
export function detectAt(abs: string, rel = '.'): Detection | undefined {
  const exists = (f: string) => fs.existsSync(path.join(abs, f));
  const pubspec = readText(path.join(abs, 'pubspec.yaml'));
  if (pubspec && /^\s*flutter:\s*$/m.test(pubspec) && /sdk:\s*flutter/.test(pubspec))
    return make(
      'flutter',
      rel,
      [clean(/^\s+flutter:\s*['"]?([^'"\n#]+)/m.exec(pubspec)?.[1])?.replace(/^/, 'Flutter ')],
      ['pubspec.yaml'],
    );

  const composer = readJson(path.join(abs, 'composer.json'));
  const laravel = rec(composer?.require)['laravel/framework'];
  if (laravel) return make('laravel', rel, [`Laravel ${clean(laravel)}`], ['composer.json']);

  const py = ['requirements.txt', 'pyproject.toml', 'Pipfile', 'setup.py', 'requirements/base.txt']
    .map((f) => ({ f, t: readText(path.join(abs, f)) }))
    .filter((x) => x.t);
  const pyHas = (re: RegExp) => py.find((x) => re.test(x.t as string));
  if (exists('manage.py') || pyHas(/^\s*["']?django\b/im)) {
    const hit = pyHas(/^\s*["']?django\b/im);
    return make('django', rel, [], [exists('manage.py') ? 'manage.py' : (hit?.f ?? 'requirements')]);
  }
  const fastapi = pyHas(/^\s*["']?fastapi\b/im);
  if (fastapi) return make('fastapi', rel, [], [fastapi.f]);
  const flask = pyHas(/^\s*["']?flask\b/im);
  if (flask) return make('flask', rel, [], [flask.f]);

  const gem = readText(path.join(abs, 'Gemfile'));
  if (gem && /^\s*gem\s+['"]rails['"]/m.test(gem)) return make('rails', rel, [], ['Gemfile']);

  const pkg = readJson(path.join(abs, 'package.json'));
  if (pkg) {
    const deps = { ...rec(pkg.devDependencies), ...rec(pkg.dependencies) };
    const v = (n: string) => clean(deps[n]);
    if (deps.expo)
      return make(
        'expo',
        rel,
        [`Expo SDK ${v('expo')?.split('.')[0]}`, deps['react-native'] && `React Native ${v('react-native')}`],
        ['package.json'],
      );
    if (deps['react-native'])
      return make('react-native', rel, [`React Native ${v('react-native')}`], ['package.json']);
    if (deps.next)
      return make('next', rel, [`Next.js ${v('next')}`, `React ${v('react')}`], ['package.json']);
    if (deps.react) return make('react-web', rel, [`React ${v('react')}`], ['package.json']);
    if (deps.vue || deps.nuxt || deps['@vue/cli-service'])
      return make(
        'vue',
        rel,
        [deps.vue && `Vue ${v('vue')}`, deps.nuxt && `Nuxt ${v('nuxt')}`],
        ['package.json'],
      );
    if (deps['@angular/core'] || exists('angular.json'))
      return make(
        'angular',
        rel,
        [deps['@angular/core'] && `Angular ${v('@angular/core')}`],
        [exists('angular.json') ? 'angular.json' : 'package.json'],
      );
    if (deps.svelte || deps['@sveltejs/kit'])
      return make(
        'svelte',
        rel,
        [deps.svelte && `Svelte ${v('svelte')}`, deps['@sveltejs/kit'] && `SvelteKit ${v('@sveltejs/kit')}`],
        ['package.json'],
      );
    if (deps['@nestjs/core']) return make('nestjs', rel, [`NestJS ${v('@nestjs/core')}`], ['package.json']);
    if (deps.express) return make('express', rel, [`Express ${v('express')}`], ['package.json']);
  }
  return undefined;
}

/** The folder itself first; else the best project among `apps/*`, `packages/*` and direct children. */
export function detectProject(root: string): { detection: Detection; others: Detection[] } {
  const abs = path.resolve(root);
  const here = detectAt(abs);
  if (here) return { detection: here, others: [] };
  const found: Detection[] = [];
  const parents = ['apps', 'packages', 'services', 'projects', '.'];
  let looked = 0;
  for (const p of parents) {
    const base = path.join(abs, p);
    let entries: fs.Dirent[];
    try {
      entries = fs.readdirSync(base, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const e of entries.sort((a, b) => a.name.localeCompare(b.name))) {
      if (!e.isDirectory() || e.name.startsWith('.') || SKIP_DIRS.has(e.name) || looked++ > 60) continue;
      if (p === '.' && parents.includes(e.name)) continue;
      const rel = path.posix.join(p === '.' ? '' : p, e.name);
      const d = detectAt(path.join(base, e.name), rel);
      if (d) found.push(d);
    }
  }
  found.sort((a, b) => RANK.indexOf(a.kind) - RANK.indexOf(b.kind) || a.dir.localeCompare(b.dir));
  if (found.length === 0)
    return {
      detection: { kind: 'unknown', label: LABELS.unknown, dir: '.', versions: [], evidence: [] },
      others: [],
    };
  return { detection: found[0], others: found.slice(1) };
}

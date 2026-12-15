import path from 'node:path';

import type { PackIndexEntry } from '../packs/catalog.js';
import { type EffortEstimate, type Risk, type WebSection, walk } from './assess.js';
import { readText } from './detect.js';

/**
 * Front end assessment for Vue, Angular and Svelte projects: what the router holds, which state, UI and form libraries are in
 * use, and the web-to-web path (same browser on both sides, so `rwa web capture` / `rwa web compare` can measure it).
 * Static analysis only: files are read, nothing is installed or run.
 */

export type FrontendKind = 'vue' | 'angular' | 'svelte';

type Estimator = (
  target: string,
  label: string,
  hours: number,
  basis: string[],
  packs: PackIndexEntry[],
  packId: string,
) => EffortEstimate;

interface Lib {
  re: RegExp;
  /** React-side replacement or advice. */
  react: string;
  kind: 'ui' | 'state' | 'forms' | 'i18n' | 'meta' | 'utility' | 'animation';
}

const LIBS: Record<FrontendKind, Lib[]> = {
  vue: [
    { re: /^pinia$/, react: 'zustand (or Redux Toolkit)', kind: 'state' },
    { re: /^vuex$/, react: 'Redux Toolkit (or zustand)', kind: 'state' },
    { re: /^vuetify$/, react: 'MUI', kind: 'ui' },
    { re: /^element-plus$|^element-ui$/, react: 'Ant Design or MUI', kind: 'ui' },
    { re: /^ant-design-vue$/, react: 'Ant Design (React)', kind: 'ui' },
    { re: /^primevue$/, react: 'PrimeReact', kind: 'ui' },
    {
      re: /^naive-ui$|^bootstrap-vue(-next)?$|^quasar$|^@quasar\/.*/,
      react: 'rebuild with a React kit',
      kind: 'ui',
    },
    { re: /^vee-validate$|^@vuelidate\/.*/, react: 'react-hook-form', kind: 'forms' },
    { re: /^vue-i18n$/, react: 'react-i18next', kind: 'i18n' },
    { re: /^@vueuse\/core$/, react: 'usehooks-ts or react-use', kind: 'utility' },
    { re: /^nuxt$|^nuxt3$/, react: 'Next.js or React Router (framework mode)', kind: 'meta' },
    { re: /^@vue\/apollo-composable$|^@vue\/apollo-option$/, react: '@apollo/client hooks', kind: 'utility' },
    { re: /^@vue\/composition-api$/, react: 'Vue 2 project: port to Vue 3 patterns first', kind: 'utility' },
    {
      re: /^vue-chartjs$|^echarts$|^vue-echarts$/,
      react: 'react-chartjs-2 or echarts-for-react',
      kind: 'utility',
    },
  ],
  angular: [
    { re: /^@ngrx\/.*/, react: 'Redux Toolkit (or zustand for @ngrx/signals)', kind: 'state' },
    { re: /^@ngxs\/store$|^@datorama\/akita$/, react: 'Redux Toolkit or zustand', kind: 'state' },
    {
      re: /^@angular\/material$|^@angular\/cdk$/,
      react: 'MUI (or Radix primitives for the CDK)',
      kind: 'ui',
    },
    { re: /^primeng$/, react: 'PrimeReact', kind: 'ui' },
    { re: /^ng-zorro-antd$/, react: 'Ant Design (React)', kind: 'ui' },
    { re: /^@ng-bootstrap\/ng-bootstrap$|^ngx-bootstrap$/, react: 'react-bootstrap', kind: 'ui' },
    { re: /^@ngx-translate\/.*|^@angular\/localize$/, react: 'react-i18next', kind: 'i18n' },
    {
      re: /^@angular\/ssr$|^@nguniversal\/.*/,
      react: 'Next.js or React Router (framework mode)',
      kind: 'meta',
    },
    { re: /^@angular\/animations$/, react: 'Motion or CSS transitions', kind: 'animation' },
    { re: /^rxjs$/, react: 'keep rxjs for streams; TanStack Query for requests', kind: 'utility' },
    { re: /^@angular\/fire$/, react: 'the plain Firebase SDK (reactfire)', kind: 'utility' },
  ],
  svelte: [
    { re: /^@sveltejs\/kit$/, react: 'Next.js or React Router (framework mode)', kind: 'meta' },
    { re: /^svelte-i18n$|^sveltekit-i18n$/, react: 'react-i18next', kind: 'i18n' },
    { re: /^svelte-forms-lib$|^sveltekit-superforms$|^felte$/, react: 'react-hook-form', kind: 'forms' },
    {
      re: /^@skeletonlabs\/.*|^flowbite-svelte$|^svelte-material-ui$|^@smui\/.*/,
      react: 'rebuild with a React kit',
      kind: 'ui',
    },
    { re: /^svelte\/transition$|^svelte-motion$/, react: 'Motion or CSS transitions', kind: 'animation' },
  ],
};

const countRe = (text: string, re: RegExp) => [...text.matchAll(re)].length;

interface Found {
  version?: string;
  bundler?: string;
  routers: string[];
  routes: WebSection['routes'];
  components: number;
  counts: Record<string, number>;
  libs: { name: string; lib: Lib }[];
  notes: string[];
}

const toRoute = (p: string) => (p.startsWith('/') ? p : `/${p}`);

function scan(abs: string, kind: FrontendKind, deps: Record<string, string>): Found {
  const exts =
    kind === 'vue'
      ? ['.vue', '.ts', '.js']
      : kind === 'angular'
        ? ['.ts', '.html']
        : ['.svelte', '.ts', '.js'];
  const files = walk(abs, exts);
  const text = new Map<string, string>();
  for (const f of files) {
    const t = readText(path.join(abs, f), 300_000);
    if (t !== undefined) text.set(f, t);
  }
  const all = [...text.entries()];
  const routes: WebSection['routes'] = [];
  const routers: string[] = [];
  const counts: Record<string, number> = {};
  const notes: string[] = [];
  const dep = (n: string) => deps[n]?.replace(/^[~^>=<\s]+/, '');
  let components = 0;
  let bundler: string | undefined;
  const addRoutesFrom = (f: string, t: string, re: RegExp) => {
    const lines = t.split('\n');
    lines.forEach((l, i) => {
      const m = re.exec(l);
      if (m) routes.push({ kind: 'page', route: toRoute(m[1]), rendering: 'client', file: f, line: i + 1 });
    });
  };

  if (kind === 'vue') {
    components = files.filter((f) => f.endsWith('.vue')).length;
    counts['script setup'] = all.filter(
      ([f, t]) => f.endsWith('.vue') && /<script[^>]*\bsetup\b/.test(t),
    ).length;
    counts['options API'] = all.filter(
      ([f, t]) =>
        f.endsWith('.vue') &&
        /export\s+default\s*(?:defineComponent\s*\()?\s*\{/.test(t) &&
        !/<script[^>]*\bsetup\b/.test(t),
    ).length;
    counts['scoped styles'] = all.filter(
      ([f, t]) => f.endsWith('.vue') && /<style[^>]*\bscoped\b/.test(t),
    ).length;
    counts.slots = all.reduce((n, [f, t]) => n + (f.endsWith('.vue') ? countRe(t, /<slot\b/g) : 0), 0);
    counts.transitions = all.reduce(
      (n, [f, t]) =>
        n + (f.endsWith('.vue') ? countRe(t, /<Transition(?:Group)?\b|<transition(?:-group)?\b/g) : 0),
      0,
    );
    counts['custom directives'] = all.reduce((n, [, t]) => n + countRe(t, /\.directive\(\s*['"]/g), 0);
    if (dep('nuxt') || dep('nuxt3')) {
      routers.push('nuxt (file-based)');
      for (const f of files.filter((x) => /(^|\/)pages\/.*\.vue$/.test(x))) {
        const rel = f
          .replace(/^.*?pages\//, '')
          .replace(/\.vue$/, '')
          .replace(/\/index$|^index$/, '')
          .replace(/\[\.\.\.(\w+)\]/g, '*')
          .replace(/\[(\w+)\]/g, ':$1');
        routes.push({ kind: 'page', route: toRoute(rel), rendering: 'ssr (Nuxt default)', file: f, line: 1 });
      }
    } else if (dep('vue-router')) {
      const mode = all.some(([, t]) => /createWebHashHistory/.test(t))
        ? 'hash'
        : all.some(([, t]) => /createWebHistory/.test(t))
          ? 'history'
          : 'unknown';
      routers.push(`vue-router ${dep('vue-router') ?? ''} (${mode} history)`.replace('  ', ' '));
      for (const [f, t] of all)
        if (
          !f.endsWith('.vue') &&
          /vue-router|RouteRecordRaw|createRouter/.test(t) &&
          /\broutes\b|createRouter/.test(t)
        )
          addRoutesFrom(f, t, /^\s*(?:\{\s*)?path:\s*['"`]([^'"`]+)['"`]/);
      if (mode === 'hash')
        notes.push(
          'Hash history: start flow states with "/#/path"; the web driver handles hash-only navigation.',
        );
    }
    if (/^[01]\./.test(dep('vue') ?? '') || /^2\./.test(dep('vue') ?? ''))
      notes.push(
        'Vue 2: the vue-to-react pack is written for Vue 3. Options API and mixins need an extra pass.',
      );
    bundler = dep('vite')
      ? 'vite'
      : dep('@vue/cli-service')
        ? 'vue-cli (webpack)'
        : dep('nuxt')
          ? 'nuxt'
          : undefined;
  } else if (kind === 'angular') {
    const ts = all.filter(([f]) => f.endsWith('.ts') && !/\.spec\.ts$/.test(f));
    components = ts.reduce((n, [, t]) => n + countRe(t, /@Component\s*\(/g), 0);
    counts.services = ts.reduce((n, [, t]) => n + countRe(t, /@Injectable\s*\(/g), 0);
    counts.NgModules = ts.reduce((n, [, t]) => n + countRe(t, /@NgModule\s*\(/g), 0);
    counts.standalone = ts.reduce((n, [, t]) => n + countRe(t, /standalone:\s*true/g), 0);
    counts.directives = ts.reduce((n, [, t]) => n + countRe(t, /@Directive\s*\(/g), 0);
    counts.pipes = ts.reduce((n, [, t]) => n + countRe(t, /@Pipe\s*\(/g), 0);
    counts['rxjs pipes'] = ts.reduce((n, [, t]) => n + countRe(t, /\.pipe\(/g), 0);
    counts.signals = ts.reduce(
      (n, [, t]) => n + countRe(t, /\b(?:signal|computed|input|output|model)\s*[<(]/g),
      0,
    );
    counts['reactive forms'] = ts.reduce(
      (n, [, t]) => n + countRe(t, /FormBuilder|FormGroup|FormControl\b/g),
      0,
    );
    counts['route guards'] = ts.reduce(
      (n, [, t]) => n + countRe(t, /canActivate|canMatch|canDeactivate/g),
      0,
    );
    if (dep('@angular/router')) {
      routers.push(`@angular/router ${dep('@angular/router') ?? ''}`);
      for (const [f, t] of ts)
        if (/Routes\b|provideRouter|RouterModule/.test(t))
          addRoutesFrom(f, t, /\bpath:\s*['"`]([^'"`]*)['"`]/);
    }
    const ng = readText(path.join(abs, 'angular.json')) ?? '';
    bundler =
      /@angular\/build|@angular-devkit\/build-angular:application/.test(ng) || dep('@angular/build')
        ? 'esbuild (Angular CLI)'
        : ng
          ? 'webpack (Angular CLI)'
          : undefined;
    if (counts.NgModules > 0 && counts.standalone === 0)
      notes.push(
        'NgModule based: routes may live in feature modules; the route list is what the scan could read.',
      );
  } else {
    components = files.filter((f) => f.endsWith('.svelte')).length;
    counts.stores = all.reduce((n, [, t]) => n + countRe(t, /from\s+['"]svelte\/store['"]/g), 0);
    counts.runes = all.reduce(
      (n, [f, t]) =>
        n +
        (f.endsWith('.svelte') || f.endsWith('.ts') || f.endsWith('.js')
          ? countRe(t, /\$(?:state|derived|effect|props)\s*[(<.]/g)
          : 0),
      0,
    );
    counts.transitions = all.reduce(
      (n, [f, t]) => n + (f.endsWith('.svelte') ? countRe(t, /\b(?:transition|in|out|animate):\w+/g) : 0),
      0,
    );
    counts.actions = all.reduce((n, [f, t]) => n + (f.endsWith('.svelte') ? countRe(t, /\suse:\w+/g) : 0), 0);
    if (dep('@sveltejs/kit')) {
      routers.push(`@sveltejs/kit ${dep('@sveltejs/kit') ?? ''} (file-based)`);
      for (const f of walk(abs, ['+page.svelte'])) {
        const rel = f
          .replace(/^.*?routes\/?/, '')
          .replace(/\+page\.svelte$/, '')
          .replace(/\/$/, '')
          .replace(/\([^)]*\)\/?/g, '')
          .replace(/\[\.\.\.(\w+)\]/g, '*')
          .replace(/\[\[?(\w+)\]?\]/g, ':$1');
        routes.push({
          kind: 'page',
          route: toRoute(rel),
          rendering: 'ssr (SvelteKit default)',
          file: f,
          line: 1,
        });
      }
    }
    if (/^[34]\./.test(dep('svelte') ?? ''))
      notes.push(
        'Svelte 3/4 syntax ($: labels, export let): the stores and reactive statements map to hooks, but check the pack notes for Svelte 5 runes first.',
      );
    bundler = dep('vite') || dep('@sveltejs/kit') ? 'vite' : undefined;
  }
  const libs = Object.keys(deps).flatMap((name) => {
    const lib = LIBS[kind].find((l) => l.re.test(name));
    return lib ? [{ name, lib }] : [];
  });
  return {
    version: dep(kind === 'angular' ? '@angular/core' : kind),
    bundler,
    routers,
    routes,
    components,
    counts,
    libs,
    notes,
  };
}

const LABEL: Record<FrontendKind, string> = { vue: 'Vue', angular: 'Angular', svelte: 'Svelte' };

export function assessFrontend(
  abs: string,
  kind: FrontendKind,
  packs: PackIndexEntry[],
  deps: Record<string, string>,
  estimate: Estimator,
): {
  counts: {
    unit: 'routes';
    units: number;
    approximate: boolean;
    dependencies: number;
    extra: { label: string; count: number }[];
  };
  risks: Risk[];
  effort: EffortEstimate[];
  notes: string[];
  steps: string[];
  web: WebSection;
} {
  const f = scan(abs, kind, deps);
  const routes = f.routes.slice(0, 200);
  const unique = new Set(routes.map((r) => r.route)).size;
  const risks: Risk[] = f.libs
    .filter((l) => l.lib.kind !== 'utility' || /Vue 2|rebuild/.test(l.lib.react))
    .map((l) => ({
      package: l.name,
      effort: /rebuild|Vue 2/.test(l.lib.react) ? ('medium' as const) : ('unmapped' as const),
      equivalent: l.lib.react,
      note: `${LABEL[kind]} ${l.lib.kind} package: replace it, do not copy it.`,
      usedBy: 0,
    }));
  for (const r of risks) if (!/rebuild|Vue 2/.test(r.equivalent)) r.effort = 'medium';

  const pack = packs.find((p) => p.from.framework === kind && p.to.framework === 'react');
  const packRef = pack ? { id: pack.id, status: pack.status, shipped: pack.shipped } : null;
  const hours = Math.max(1, unique) * 4 + f.components * 1 + f.libs.length * 4 + 16;
  const effort = [
    estimate(
      'react',
      `${LABEL[kind]} to React`,
      hours,
      [
        `${Math.max(1, unique)} routes x 4 h`,
        `${f.components} components x 1 h`,
        `${f.libs.length} libraries to replace x 4 h`,
        '16 h app shell',
      ],
      packs,
      `${kind}-to-react`,
    ),
  ];
  const note = pack
    ? `Pack ${pack.id} is ${pack.status}; ${pack.status === 'experimental' ? 'its proof is one sample app' : 'see its proof report'}. Both sides run in the same browser, so the replica (pixel) check is tried first, structure second.`
    : `No ${kind}-to-react pack yet. The check still works on any web app: both sides run in headless Chrome.`;
  const web: WebSection = {
    adapter: { id: kind, version: f.version, routers: f.routers, bundler: f.bundler },
    counts: {
      pages: unique,
      apiRoutes: 0,
      apiOperations: 0,
      serverActions: 0,
      middleware: 0,
      serverPages: routes.filter((r) => r.rendering?.startsWith('ssr')).length,
      clientPages: routes.filter((r) => !r.rendering?.startsWith('ssr')).length,
      clientComponents: f.components,
      componentsWithoutDirective: 0,
    },
    routes,
    split: {
      backend: [
        'Not part of this path: a front end calls an API (check the API separately with `rwa parity api`).',
      ],
      frontend: [
        `${f.components} ${kind === 'angular' ? 'components' : 'component files'}`,
        ...Object.entries(f.counts)
          .filter(([, n]) => n > 0)
          .map(([k, n]) => `${n} ${k}`),
        ...f.libs.map((l) => `${l.name} (${l.lib.kind}) -> ${l.lib.react}`),
      ],
    },
    paths: [
      {
        id: `${kind}-to-react`,
        title: `${LABEL[kind]} to React`,
        side: 'frontend',
        to: 'react',
        verify:
          'rwa web capture / rwa web compare [--pixel] (both sides in headless Chrome; see docs/web-to-web.md)',
        pack: packRef,
        proven: false,
        note,
      },
    ],
    capabilities: { dataLayer: [], auth: [], edgeRuntimeFiles: 0, uploads: 0, envVars: 0, caching: [] },
    effortNote:
      'Front end estimate: 4 h per route, 1 h per component, 4 h per library to replace, 16 h app shell. Static analysis only: counts times constants, not measurements.',
  };
  const extra = Object.entries(f.counts)
    .filter(([, n]) => n > 0)
    .map(([label, count]) => ({ label, count }))
    .slice(0, 4);
  return {
    counts: {
      unit: 'routes',
      units: unique,
      approximate: true,
      dependencies: Object.keys(deps).length,
      extra: [
        { label: kind === 'angular' ? 'components' : 'component files', count: f.components },
        ...extra,
      ],
    },
    risks,
    effort,
    notes: [
      ...f.notes,
      ...(routes.length === 0
        ? ['No route table was found: the app may use a router the scan does not read yet.']
        : []),
    ],
    steps: [
      pack
        ? `Follow packs/${pack.id}/SKILL.md (status: ${pack.status})`
        : 'Check `rwa pack catalog`: no pack for this pair yet',
      'Capture the original: rwa web capture <url|built-dir> --flow flow.json --device desktop-1280 (and a phone profile)',
      'Port one route at a time, capture the port with the same flow, then rwa web compare (structure) and --pixel (replica)',
    ],
    web,
  };
}

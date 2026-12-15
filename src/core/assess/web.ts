import { discoverRoutes } from '../frameworks/index.js';
import type { Discovery } from '../frameworks/types.js';
import type { PackIndexEntry } from '../packs/catalog.js';
import type { EffortEstimate, Risk, WebSection } from './assess.js';

type Estimator = (
  target: string,
  label: string,
  hours: number,
  basis: string[],
  packs: PackIndexEntry[],
  packId: string,
) => EffortEstimate;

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

const HARD_CATEGORIES = new Set([
  'rich-text editor',
  '3d / canvas engine',
  'maps',
  'pdf',
  'audio / video',
  'web3',
]);

export const WEB_EFFORT_NOTE =
  'Web estimates: each route handler verb 1.5 h, server action 2 h, middleware 3 h, auth 10 h, data layer 4-8 h, uploads 4 h, ' +
  'cache invalidation 3 h, API shell 8 h; Expo side 4 h per page (+1.5 h when the page renders on the server), 3 h per web-only ' +
  'package, 8 h per heavy package (maps, editors, 3D, PDF, media), 16 h app shell. Static analysis only: these are counts times ' +
  'constants, not measurements.';

interface Dep {
  deps: Record<string, string>;
}

export function assessWebProject(
  abs: string,
  kind: 'next' | 'react-web',
  packs: PackIndexEntry[],
  deps: Dep['deps'],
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
  web?: WebSection;
} {
  const d: Discovery | undefined = discoverRoutes(abs, kind === 'next' ? 'nextjs' : 'react-web');
  const notes: string[] = [];
  if (!d) {
    return {
      counts: {
        unit: 'routes',
        units: 0,
        approximate: true,
        dependencies: Object.keys(deps).length,
        extra: [],
      },
      risks: [],
      effort: [],
      notes: ['Route discovery found nothing to read in this folder.'],
      steps: ['Point assess at the project folder: rwa assess path/to/app'],
    };
  }
  const pages = d.pages.filter((p) => !p.special);
  const heuristic = pages.length > 0 && pages.every((p) => p.heuristic);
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
  for (const h of d.heavyDeps) {
    if (h.category === 'ui kit (web)' || h.category === 'animation' || h.category === 'charts') {
      if (
        risks.some(
          (r) =>
            r.package === h.package || (h.package === '@radix-ui/*' && r.package.startsWith('@radix-ui/')),
        )
      )
        continue;
    }
    if (risks.some((r) => r.package === h.package)) continue;
    risks.push({
      package: h.package,
      effort: HARD_CATEGORIES.has(h.category) ? 'hard' : 'medium',
      equivalent: h.native,
      note: `Heavy web package (${h.category}).`,
      usedBy: 0,
    });
  }
  risks.sort((a, b) =>
    a.effort === b.effort ? a.package.localeCompare(b.package) : a.effort === 'hard' ? -1 : 1,
  );
  const hardRisks = risks.filter((r) => r.effort === 'hard').length;
  const otherRisks = risks.length - hardRisks;

  const c = d.counts;
  const expoHours =
    pages.length * 4 + (kind === 'next' ? c.serverPages * 1.5 : 0) + otherRisks * 3 + hardRisks * 8 + 16;
  const expoBasis = [
    `${pages.length} routes x 4 h: ${pages.length * 4} h`,
    ...(kind === 'next' && c.serverPages
      ? [
          `${c.serverPages} server-rendered pages x 1.5 h (data loading moves to API calls): ${c.serverPages * 1.5} h`,
        ]
      : []),
    `${otherRisks} web-only packages x 3 h: ${otherRisks * 3} h`,
    ...(hardRisks ? [`${hardRisks} heavy packages x 8 h: ${hardRisks * 8} h`] : []),
    'app shell: 16 h',
    'logic and state carry over; UI is rebuilt',
  ];

  const effort: EffortEstimate[] = [];
  const expoPack = kind === 'next' ? 'nextjs-to-expo' : 'react-web-to-expo';
  effort.push(
    estimate('react-native-expo', 'React Native / Expo (front end)', expoHours, expoBasis, packs, expoPack),
  );

  const hasAuth =
    d.auth.some((a) => a.kind !== 'password-hash' && a.kind !== 'jwt') ||
    d.auth.some((a) => a.kind === 'jwt');
  const dataKinds = d.dataLayer.filter(
    (k) =>
      !['react-query', 'axios', 'graphql'].includes(k.kind) ||
      d.apiRoutes.some((r) => r.tags.includes('graphql')),
  );
  const supabase = d.dataLayer.some((k) => k.kind === 'supabase');
  const backendHasWork = c.apiOperations + c.serverActions + c.middleware > 0;
  if (kind === 'next' && backendHasWork) {
    const dataHours = dataKinds.length ? (supabase ? 8 : 4) : 0;
    const revalidates = d.caching.some((k) =>
      ['revalidatePath', 'revalidateTag', 'unstable_cache'].includes(k.kind),
    );
    const apiHours =
      c.apiOperations * 1.5 +
      c.serverActions * 2 +
      c.middleware * 3 +
      (hasAuth ? 10 : 0) +
      dataHours +
      (d.uploads.length ? 4 : 0) +
      (revalidates ? 3 : 0) +
      8;
    const basis = [
      `${c.apiOperations} route handler verbs x 1.5 h: ${c.apiOperations * 1.5} h`,
      ...(c.serverActions ? [`${c.serverActions} server actions x 2 h: ${c.serverActions * 2} h`] : []),
      ...(c.middleware ? [`${c.middleware} middleware x 3 h: ${c.middleware * 3} h`] : []),
      ...(hasAuth ? ['auth: 10 h'] : []),
      ...(dataHours ? [`data layer (${dataKinds.map((k) => k.kind).join(', ')}): ${dataHours} h`] : []),
      ...(d.uploads.length ? ['uploads: 4 h'] : []),
      ...(revalidates ? ['cache invalidation: 3 h'] : []),
      'API shell (server, config, build): 8 h',
      'Hono and NestJS cost about the same; only Express has a pack',
    ];
    effort.unshift(
      estimate(
        'express',
        'API server: Express (or Hono / NestJS)',
        apiHours,
        basis,
        packs,
        'nextjs-api-to-express',
      ),
    );
  }

  const find = (id: string) => {
    const p = packs.find((x) => x.id === id);
    return p ? { id: p.id, status: p.status, shipped: p.shipped } : null;
  };
  const paths: WebSection['paths'] = [];
  if (kind === 'next') {
    if (backendHasWork) {
      const pack = find('nextjs-api-to-express');
      paths.push({
        id: 'next-to-api',
        title: 'Next.js route handlers to an API server (Express, Hono or NestJS)',
        side: 'backend',
        to: 'express | hono | nestjs',
        verify:
          'rwa parity api (replay one corpus on both backends; rwa routes --requests makes a starter corpus)',
        pack,
        proven: false,
        note: pack
          ? `Pack ${pack.id} (Express only) is ${pack.status}; not proven on a real Next.js app yet. Hono and NestJS have no pack.`
          : 'No pack and no recorded proof; the API parity loop itself works on any HTTP backend.',
      });
    }
    const nx = find('nextjs-to-expo');
    paths.push({
      id: 'next-to-expo',
      title: 'Next.js front end to Expo (React Native)',
      side: 'frontend',
      to: 'expo',
      verify: 'rwa web capture / rwa web compare (web at phone size vs the Expo screens)',
      pack: nx,
      proven: false,
      note: nx
        ? `Pack ${nx.id} is ${nx.status}; not proven on a real Next.js app yet.`
        : 'No nextjs-to-expo pack yet. react-web-to-expo covers the client-side UI only (no server components, no routing conventions).',
    });
  } else {
    const rw = find('react-web-to-expo');
    paths.push({
      id: 'react-web-to-expo',
      title: 'React web app to Expo (React Native)',
      side: 'frontend',
      to: 'expo',
      verify: 'rwa web capture / rwa web compare (see docs/web-to-expo.md)',
      pack: rw,
      proven: false,
      note: rw
        ? `Pack ${rw.id} is ${rw.status}: one sample app was ported; other apps are unproven.`
        : 'No pack found.',
    });
  }

  if (heuristic)
    notes.push(
      'No router was found: the screens listed are page components in a pages/screens/views folder (route unknown).',
    );
  for (const w of d.warnings) if (!heuristic || !/No router found/.test(w)) notes.push(w);
  if (kind === 'next' && c.apiOperations === 0 && c.serverActions === 0)
    notes.push(
      'No API routes or server actions found: this looks like a front end only, so there is no backend to port.',
    );
  if (pages.length === 0 && !heuristic)
    notes.push('No routes found (no Next.js pages, no react-router): counted as 0 routes, maybe one page.');

  const dependencies = Object.keys(deps).length;
  const extra =
    kind === 'next'
      ? [
          { label: 'API route handlers', count: c.apiRoutes },
          { label: 'API operations (verbs)', count: c.apiOperations },
          { label: 'server actions', count: c.serverActions },
          { label: 'server-rendered pages', count: c.serverPages },
          { label: 'client pages', count: c.clientPages },
          { label: 'client components ("use client")', count: d.components.clientDirective },
          { label: 'components without directive', count: d.components.noDirective },
          { label: 'web-only packages', count: webOnly.length },
        ]
      : [{ label: 'web-only packages', count: webOnly.length }];

  const web: WebSection = {
    adapter: {
      id: d.adapter.id,
      version: d.framework.version,
      routers: d.framework.routers,
      bundler: d.framework.bundler,
    },
    counts: {
      pages: c.pages,
      apiRoutes: c.apiRoutes,
      apiOperations: c.apiOperations,
      serverActions: c.serverActions,
      middleware: c.middleware,
      serverPages: c.serverPages,
      clientPages: c.clientPages,
      clientComponents: d.components.clientDirective,
      componentsWithoutDirective: d.components.noDirective,
    },
    routes: [
      ...pages.map((p) => ({
        kind: 'page' as const,
        route: p.route,
        rendering: p.rendering,
        file: p.file,
        line: p.line,
      })),
      ...d.apiRoutes.map((r) => ({
        kind: 'api' as const,
        route: r.route,
        methods: r.methods.map((m) => m.method),
        file: r.file,
        line: r.line,
      })),
    ],
    split: {
      backend:
        kind !== 'next'
          ? []
          : [
              `${c.apiOperations} API ${c.apiOperations === 1 ? 'operation' : 'operations'} in ${c.apiRoutes} route ${c.apiRoutes === 1 ? 'handler' : 'handlers'}`,
              `${c.serverActions} server ${c.serverActions === 1 ? 'action' : 'actions'}`,
              `${c.middleware} middleware`,
              ...(d.dataLayer.length
                ? [
                    `data: ${
                      d.dataLayer
                        .filter((k) => !['react-query', 'axios'].includes(k.kind))
                        .map((k) => k.kind)
                        .join(', ') || 'none'
                    }`,
                  ]
                : []),
              ...(hasAuth ? [`auth: ${d.auth.map((a) => a.kind).join(', ')}`] : []),
            ],
      frontend: [
        `${pages.length} pages (${c.serverPages} server-rendered, ${c.clientPages} client)`,
        ...(d.heavyDeps.length
          ? [`${d.heavyDeps.length} heavy web ${d.heavyDeps.length === 1 ? 'package' : 'packages'}`]
          : []),
      ],
    },
    paths,
    capabilities: {
      dataLayer: d.dataLayer.map((k) => k.kind),
      auth: d.auth.map((k) => k.kind),
      edgeRuntimeFiles: d.runtimeHints.filter((h) => h.runtime === 'edge').length,
      uploads: d.uploads.length,
      envVars: d.env.length,
      caching: d.caching.map((k) => k.kind),
    },
    effortNote: WEB_EFFORT_NOTE,
  };

  const steps =
    kind === 'next'
      ? [
          'rwa routes . --json   (every page, API verb, server action with file:line)',
          ...(backendHasWork
            ? [
                'rwa routes . --requests   (starter corpus for rwa parity api; fill in auth and path variables)',
              ]
            : []),
          'Check PACKS.md for the pack of your pair, or request one',
        ]
      : [
          'rwa routes . --json   (every route with file:line)',
          'List the data each route loads before you start; check PACKS.md for the web-to-Expo pack',
        ];

  return {
    counts: { unit: 'routes', units: pages.length, approximate: heuristic, dependencies, extra },
    risks,
    effort,
    notes,
    steps,
    web,
  };
}

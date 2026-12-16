import fs from 'node:fs';
import path from 'node:path';

import { readJson, readText } from '../assess/detect.js';
import type { Capability, ClientApiCall, Discovery, EnvVar, Evidence, HeavyDep, Runtime } from './types.js';
import { byEvidence, dedupeEvidence, manifestLine, type Src } from './util.js';

const EVIDENCE_CAP = 12;

export function allDeps(root: string): Record<string, string> {
  const pkg = readJson(path.join(root, 'package.json'));
  const out: Record<string, string> = {};
  for (const k of ['dependencies', 'devDependencies'])
    for (const [n, v] of Object.entries((pkg?.[k] ?? {}) as Record<string, unknown>))
      if (typeof v === 'string') out[n] = v;
  return out;
}

export const cleanVersion = (v: string | undefined): string | undefined =>
  v?.replace(/^[~^>=<\s]+/, '').trim() || undefined;

// -------------------------------------------------------------------------------------------
// environment variables
// -------------------------------------------------------------------------------------------

const ENV_USE = [
  /\bprocess\.env\.([A-Za-z_][A-Za-z0-9_]*)/g,
  /\bprocess\.env\[\s*['"]([A-Za-z_][A-Za-z0-9_]*)['"]\s*\]/g,
  /\bimport\.meta\.env\.([A-Za-z_][A-Za-z0-9_]*)/g,
];
const ENV_IGNORE = new Set(['NODE_ENV', 'NEXT_RUNTIME', 'MODE', 'DEV', 'PROD', 'SSR', 'BASE_URL']);
const ENV_PUBLIC = /^(NEXT_PUBLIC_|VITE_|REACT_APP_|PUBLIC_|EXPO_PUBLIC_)/;
const ENV_FILES = ['.env.example', '.env.sample', '.env.template', '.env.local.example', '.env.development'];

export function scanEnv(root: string, srcs: Src[]): EnvVar[] {
  const map = new Map<string, Evidence[]>();
  for (const s of srcs)
    for (const re of ENV_USE)
      for (const m of s.text.matchAll(re)) {
        if (ENV_IGNORE.has(m[1])) continue;
        const list = map.get(m[1]) ?? [];
        list.push(s.ev(m.index ?? 0));
        map.set(m[1], list);
      }
  const declared = new Map<string, Evidence>();
  for (const f of ENV_FILES) {
    const t = readText(path.join(root, f), 100_000);
    if (!t) continue;
    t.split('\n').forEach((line, i) => {
      const m = /^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=/.exec(line);
      if (m && !declared.has(m[1]) && !ENV_IGNORE.has(m[1])) declared.set(m[1], { file: f, line: i + 1 });
    });
  }
  const names = [...new Set([...map.keys(), ...declared.keys()])].sort();
  return names.map((name) => {
    const uses = dedupeEvidence(map.get(name) ?? []);
    return {
      name,
      public: ENV_PUBLIC.test(name),
      declaredIn: declared.get(name),
      uses: uses.slice(0, 5),
      useCount: uses.length,
    } satisfies EnvVar;
  });
}

// -------------------------------------------------------------------------------------------
// uploads
// -------------------------------------------------------------------------------------------

const UPLOAD_RES = [
  /\.formData\s*\(\s*\)/g,
  /multipart\/form-data/g,
  /\bfrom\s+['"](?:formidable|multer|busboy|next-connect-multer|@uploadthing\/[\w-]+|uploadthing(?:\/[\w-]+)?|multiparty)['"]/g,
  /\brequire\(\s*['"](?:formidable|multer|busboy|multiparty)['"]\s*\)/g,
  /\binstanceof\s+File\b/g,
];

export function uploadHits(s: Src): number[] {
  const hits: number[] = [];
  for (const re of UPLOAD_RES) for (const m of s.text.matchAll(re)) hits.push(m.index ?? 0);
  return hits.sort((a, b) => a - b);
}

export function scanUploads(srcs: Src[]): Evidence[] {
  const ev: Evidence[] = [];
  for (const s of srcs) for (const i of uploadHits(s)) ev.push(s.ev(i));
  return dedupeEvidence(ev).slice(0, 40);
}

// -------------------------------------------------------------------------------------------
// auth
// -------------------------------------------------------------------------------------------

interface AuthKind {
  kind: string;
  deps: RegExp;
  code: RegExp[];
  /** Generic call names (`useAuth(`) only count when the package is a dependency. */
  needsDep?: boolean;
}
const AUTH: AuthKind[] = [
  {
    kind: 'next-auth',
    deps: /^next-auth$/,
    code: [/\bNextAuth\s*\(/g, /\bgetServerSession\s*\(/g, /\buseSession\s*\(/g, /\bSessionProvider\b/g],
  },
  { kind: 'authjs', deps: /^(@auth\/core|@auth\/[\w-]+-adapter)$/, code: [] },
  { kind: 'better-auth', deps: /^better-auth$/, code: [/\bbetterAuth\s*\(/g] },
  {
    kind: 'clerk',
    deps: /^@clerk\//,
    code: [/\bclerkMiddleware\s*\(/g, /\bauthMiddleware\s*\(/g, /\bcurrentUser\s*\(/g, /\buseAuth\s*\(/g],
  },
  {
    kind: 'supabase-auth',
    deps: /^(@supabase\/ssr|@supabase\/auth-helpers-[\w-]+|@supabase\/auth-ui-react)$/,
    code: [/\.auth\.(?:getUser|getSession|signIn\w*|signUp|signOut)\s*\(/g],
  },
  { kind: 'lucia', deps: /^lucia$/, code: [/\bnew Lucia\s*\(/g] },
  { kind: 'auth0', deps: /^@auth0\//, code: [/\bwithApiAuthRequired\s*\(/g, /\buseUser\s*\(/g] },
  { kind: 'firebase-auth', deps: /^firebase$/, code: [/\bgetAuth\s*\(/g, /\bonAuthStateChanged\s*\(/g] },
  { kind: 'iron-session', deps: /^iron-session$/, code: [/\bgetIronSession\s*\(/g] },
  { kind: 'jwt', deps: /^(jsonwebtoken|jose)$/, code: [/\bjwt\.(?:sign|verify)\s*\(/g, /\bjwtVerify\s*\(/g] },
  { kind: 'password-hash', deps: /^(bcrypt|bcryptjs|argon2|@node-rs\/(?:bcrypt|argon2))$/, code: [] },
  { kind: 'oidc-client', deps: /^(oidc-client-ts|react-oidc-context|@okta\/okta-react)$/, code: [] },
];

/** Code patterns that mean "this handler looks at who is calling" (a hint, not proof). */
const NEEDS_DEP = new Set([
  'clerk',
  'auth0',
  'firebase-auth',
  'jwt',
  'lucia',
  'supabase-auth',
  'iron-session',
  'better-auth',
]);

export const AUTH_GUARD =
  /\b(?:getServerSession|getToken|getSession|currentUser|getCurrentUser|auth\(\s*\)|withAuth|withApiAuthRequired|requireAuth|requireUser|verifyToken|verifyJwt|jwt\.verify|jwtVerify|getUser)\s*\(|\bAuthorization\b|\bauthorization\b|\bBearer\b|\bsession\.user\b/;

export function scanAuth(root: string, srcs: Src[], deps: Record<string, string>): Capability[] {
  const out: Capability[] = [];
  for (const a of AUTH) {
    const dep = Object.keys(deps)
      .sort()
      .find((d) => a.deps.test(d));
    const hits: Evidence[] = [];
    for (const s of srcs)
      for (const re of a.code) for (const m of s.text.matchAll(re)) hits.push(s.ev(m.index ?? 0));
    if (!dep && (hits.length === 0 || NEEDS_DEP.has(a.kind))) continue;
    const code = dedupeEvidence(hits);
    const evidence: Evidence[] = [];
    if (dep) evidence.push({ file: 'package.json', line: manifestLine(root, dep) });
    evidence.push(...code.slice(0, EVIDENCE_CAP));
    out.push({
      kind: a.kind,
      evidence,
      count: code.length + (dep ? 1 : 0),
      detail: dep ? { package: dep } : undefined,
    });
  }
  return out;
}

// -------------------------------------------------------------------------------------------
// data layer
// -------------------------------------------------------------------------------------------

interface DataKind {
  kind: string;
  deps: RegExp;
  code: RegExp[];
}
const DATA: DataKind[] = [
  { kind: 'prisma', deps: /^(@prisma\/client|prisma)$/, code: [/\bnew PrismaClient\s*\(/g] },
  {
    kind: 'drizzle',
    deps: /^drizzle-orm$/,
    code: [/\bdrizzle\s*\(/g, /\b(?:pgTable|mysqlTable|sqliteTable)\s*\(/g],
  },
  {
    kind: 'supabase',
    deps: /^(@supabase\/supabase-js|@supabase\/ssr)$/,
    code: [/\bcreate(?:Server|Browser)?Client\s*\(\s*(?:process\.env|import\.meta\.env|['"`])/g],
  },
  { kind: 'mongoose', deps: /^mongoose$/, code: [/\bmongoose\.model\s*\(/g, /\bnew Schema\s*\(/g] },
  { kind: 'typeorm', deps: /^typeorm$/, code: [/@Entity\s*\(/g] },
  { kind: 'sequelize', deps: /^sequelize$/, code: [/\bsequelize\.define\s*\(/g] },
  { kind: 'knex', deps: /^knex$/, code: [] },
  { kind: 'kysely', deps: /^kysely$/, code: [] },
  {
    kind: 'sql-client',
    deps: /^(pg|mysql2?|better-sqlite3|sqlite3|@vercel\/postgres|@neondatabase\/serverless|@planetscale\/database|@libsql\/client|postgres)$/,
    code: [],
  },
  { kind: 'mongodb', deps: /^mongodb$/, code: [] },
  { kind: 'firebase', deps: /^(firebase|firebase-admin)$/, code: [/\bgetFirestore\s*\(/g] },
  { kind: 'redis', deps: /^(redis|ioredis|@upstash\/redis)$/, code: [] },
  {
    kind: 'trpc',
    deps: /^@trpc\//,
    code: [/\binitTRPC\b/g, /\bfetchRequestHandler\s*\(/g, /\bcreateNextApiHandler\s*\(/g],
  },
  {
    kind: 'graphql',
    deps: /^(graphql|@apollo\/(?:server|client)|apollo-server[\w-]*|graphql-yoga|graphql-request|urql|@urql\/[\w-]+|type-graphql|@pothos\/core|nexus)$/,
    code: [/\bnew ApolloServer\s*\(/g, /\bcreateYoga\s*\(/g, /\bgraphqlHTTP\s*\(/g, /\bgql\s*`/g],
  },
  { kind: 'react-query', deps: /^(@tanstack\/react-query|swr)$/, code: [] },
  { kind: 'axios', deps: /^axios$/, code: [] },
];

function prismaDetail(root: string): Record<string, string | number | string[]> | undefined {
  const cands = ['prisma/schema.prisma', 'src/prisma/schema.prisma', 'schema.prisma'];
  const dir = path.join(root, 'prisma/schema');
  try {
    for (const f of fs.readdirSync(dir).sort()) if (f.endsWith('.prisma')) cands.push(`prisma/schema/${f}`);
  } catch {
    /* none */
  }
  const models: string[] = [];
  let provider: string | undefined;
  let file: string | undefined;
  for (const c of cands) {
    const t = readText(path.join(root, c), 400_000);
    if (!t) continue;
    file = file ?? c;
    for (const m of t.matchAll(/^\s*model\s+(\w+)\s*\{/gm)) models.push(m[1]);
    provider = provider ?? /datasource\s+\w+\s*\{[^}]*?provider\s*=\s*"(\w+)"/.exec(t)?.[1];
  }
  if (!file) return undefined;
  return { schema: file, models: models.sort(), provider: provider ?? 'unknown' };
}

export function scanDataLayer(root: string, srcs: Src[], deps: Record<string, string>): Capability[] {
  const out: Capability[] = [];
  for (const d of DATA) {
    const dep = Object.keys(deps)
      .sort()
      .find((n) => d.deps.test(n));
    const hits: Evidence[] = [];
    for (const s of srcs)
      for (const re of d.code) for (const m of s.text.matchAll(re)) hits.push(s.ev(m.index ?? 0));
    if (!dep && hits.length === 0) continue;
    const code = dedupeEvidence(hits);
    const evidence: Evidence[] = [];
    if (dep) evidence.push({ file: 'package.json', line: manifestLine(root, dep) });
    evidence.push(...code.slice(0, EVIDENCE_CAP));
    const detail: Record<string, string | number | string[]> = {};
    if (dep) detail.package = dep;
    if (d.kind === 'prisma') Object.assign(detail, prismaDetail(root));
    if (d.kind === 'drizzle') {
      const tables: string[] = [];
      for (const s of srcs)
        for (const m of s.text.matchAll(/\b(?:pgTable|mysqlTable|sqliteTable)\s*\(\s*['"]([\w-]+)['"]/g))
          tables.push(m[1]);
      detail.tables = [...new Set(tables)].sort();
    }
    if (d.kind === 'supabase') {
      const tables: string[] = [];
      for (const s of srcs)
        for (const m of s.text.matchAll(/\.from\(\s*['"]([\w.-]+)['"]\s*\)\s*\./g)) tables.push(m[1]);
      detail.tables = [...new Set(tables)].sort();
    }
    out.push({
      kind: d.kind,
      evidence,
      count: code.length + (dep ? 1 : 0),
      detail: Object.keys(detail).length ? detail : undefined,
    });
  }
  return out;
}

// -------------------------------------------------------------------------------------------
// caching and rendering hints
// -------------------------------------------------------------------------------------------

const CACHE: [string, RegExp][] = [
  ['revalidatePath', /\brevalidatePath\s*\(/g],
  ['revalidateTag', /\brevalidateTag\s*\(/g],
  ['unstable_cache', /\bunstable_cache\s*\(/g],
  ['use-cache-directive', /^\s*['"]use cache(?::\s*\w+)?['"]/gm],
  ['fetch-cache-option', /\bcache\s*:\s*['"](?:no-store|force-cache|no-cache|reload)['"]/g],
  ['fetch-revalidate', /\bnext\s*:\s*\{[^}]*\b(?:revalidate|tags)\s*:/g],
  ['route-segment-config', /\bexport\s+const\s+(?:revalidate|dynamic|fetchCache|dynamicParams)\s*=/g],
  [
    'generateStaticParams',
    /\bexport\s+(?:async\s+)?function\s+generateStaticParams\b|\bexport\s+const\s+generateStaticParams\b/g,
  ],
  [
    'getStaticProps',
    /\bexport\s+(?:async\s+)?function\s+getStaticProps\b|\bexport\s+const\s+getStaticProps\b/g,
  ],
  [
    'getStaticPaths',
    /\bexport\s+(?:async\s+)?function\s+getStaticPaths\b|\bexport\s+const\s+getStaticPaths\b/g,
  ],
  [
    'getServerSideProps',
    /\bexport\s+(?:async\s+)?function\s+getServerSideProps\b|\bexport\s+const\s+getServerSideProps\b/g,
  ],
  ['getInitialProps', /\.getInitialProps\s*=/g],
];

export function scanCaching(srcs: Src[]): Capability[] {
  const out: Capability[] = [];
  for (const [kind, re] of CACHE) {
    const hits: Evidence[] = [];
    for (const s of srcs) for (const m of s.text.matchAll(re)) hits.push(s.ev(m.index ?? 0));
    if (!hits.length) continue;
    const ev = dedupeEvidence(hits);
    out.push({ kind, evidence: ev.slice(0, EVIDENCE_CAP), count: ev.length });
  }
  return out;
}

// -------------------------------------------------------------------------------------------
// runtime hints
// -------------------------------------------------------------------------------------------

export function runtimeOf(s: Src): { runtime: Runtime; line: number } | undefined {
  const m =
    /\bexport\s+const\s+runtime\s*=\s*['"](edge|nodejs|experimental-edge)['"]/.exec(s.text) ??
    /\bruntime\s*:\s*['"](edge|nodejs|experimental-edge)['"]/.exec(s.text);
  if (!m) return undefined;
  return { runtime: m[1] === 'nodejs' ? 'node' : 'edge', line: s.lineAt(m.index) };
}

// -------------------------------------------------------------------------------------------
// heavy dependencies (what is costly to move to a native app)
// -------------------------------------------------------------------------------------------

const HEAVY: [string, RegExp, string][] = [
  [
    'charts',
    /^(recharts|chart\.js|react-chartjs-2|d3|d3-[\w-]+|echarts|echarts-for-react|victory|@nivo\/[\w-]+|apexcharts|react-apexcharts|highcharts|highcharts-react-official|@visx\/[\w-]+)$/,
    'react-native-svg + victory-native or react-native-skia',
  ],
  [
    'maps',
    /^(leaflet|react-leaflet|mapbox-gl|react-map-gl|maplibre-gl|@react-google-maps\/api|@googlemaps\/[\w-]+|google-map-react)$/,
    'react-native-maps (or a WebView)',
  ],
  [
    'rich-text editor',
    /^(monaco-editor|@monaco-editor\/react|codemirror|@codemirror\/[\w-]+|@uiw\/react-codemirror|quill|react-quill|slate|slate-react|@tiptap\/[\w-]+|draft-js|lexical|@lexical\/[\w-]+|@ckeditor\/[\w-]+|ckeditor5)$/,
    'no native equivalent: WebView or rebuild',
  ],
  [
    '3d / canvas engine',
    /^(three|@react-three\/[\w-]+|babylonjs|@babylonjs\/[\w-]+|pixi\.js|@pixi\/[\w-]+|phaser|konva|react-konva|fabric|p5|@excalidraw\/excalidraw|tldraw)$/,
    'expo-gl, react-native-skia or a WebView',
  ],
  [
    'pdf',
    /^(pdfjs-dist|react-pdf|@react-pdf\/renderer|jspdf|pdf-lib|html2canvas)$/,
    'react-native-pdf, expo-print, or server-side rendering',
  ],
  [
    'audio / video',
    /^(video\.js|hls\.js|react-player|wavesurfer\.js|tone|howler|plyr|shaka-player)$/,
    'expo-video, expo-audio',
  ],
  [
    'data grid',
    /^(ag-grid-community|ag-grid-react|handsontable|@mui\/x-data-grid|react-data-grid|@glideapps\/glide-data-grid)$/,
    'FlashList / SectionList rebuild',
  ],
  [
    'animation',
    /^(framer-motion|motion|gsap|lottie-web|lottie-react|react-spring|@react-spring\/[\w-]+|animejs)$/,
    'react-native-reanimated, lottie-react-native',
  ],
  [
    'drag and drop',
    /^(react-dnd|react-dnd-html5-backend|@dnd-kit\/[\w-]+|react-beautiful-dnd|@hello-pangea\/dnd|sortablejs)$/,
    'react-native-gesture-handler + reanimated',
  ],
  [
    'payments',
    /^(@stripe\/stripe-js|@stripe\/react-stripe-js|@paypal\/react-paypal-js)$/,
    '@stripe/stripe-react-native or a hosted checkout',
  ],
  [
    'realtime',
    /^(socket\.io-client|pusher-js|ably|@ably\/[\w-]+|@microsoft\/signalr)$/,
    'works over WebSocket; check background behaviour',
  ],
  [
    'web3',
    /^(ethers|wagmi|viem|web3|@web3-react\/[\w-]+|@rainbow-me\/rainbowkit)$/,
    'WalletConnect / native wallet SDKs',
  ],
  [
    'ui kit (web)',
    /^(@mui\/material|@mui\/joy|antd|@chakra-ui\/react|@mantine\/core|react-bootstrap|@headlessui\/react|@radix-ui\/react-[\w-]+|primereact|semantic-ui-react)$/,
    'rebuild with React Native components (react-native-paper, tamagui)',
  ],
];

export function scanHeavyDeps(root: string, deps: Record<string, string>): HeavyDep[] {
  const out: HeavyDep[] = [];
  const seenCat = new Map<string, number>();
  for (const name of Object.keys(deps).sort())
    for (const [category, re, native] of HEAVY)
      if (re.test(name)) {
        // many @radix-ui/* packages are one finding, not twenty
        const key = `${category}:${name.startsWith('@radix-ui/') ? '@radix-ui' : name}`;
        if (seenCat.has(key)) continue;
        seenCat.set(key, 1);
        out.push({
          package: name.startsWith('@radix-ui/') ? '@radix-ui/*' : name,
          version: cleanVersion(deps[name]) ?? '',
          category,
          native,
          evidence: { file: 'package.json', line: manifestLine(root, name) },
        });
        break;
      }
  return out;
}

// -------------------------------------------------------------------------------------------
// front-end API calls
// -------------------------------------------------------------------------------------------

export function scanClientApiCalls(srcs: Src[]): ClientApiCall[] {
  const out: ClientApiCall[] = [];
  const re =
    /\b(?:fetch|axios(?:\.(get|post|put|patch|delete))?|api(?:Client)?\.(get|post|put|patch|delete)|http\.(get|post|put|patch|delete)|ky\.(get|post|put|patch|delete))\s*\(\s*(['"`])([^'"`\n]+)\5/g;
  for (const s of srcs)
    for (const m of s.text.matchAll(re)) {
      const p = m[6];
      if (!/^(\/|https?:\/\/|\$\{)/.test(p) && !/^[\w-]+\//.test(p)) continue;
      const method = (m[1] ?? m[2] ?? m[3] ?? m[4])?.toUpperCase();
      out.push({ ...s.ev(m.index ?? 0), path: p, method });
    }
  return out.sort((a, b) => byEvidence(a, b) || a.path.localeCompare(b.path)).slice(0, 200);
}

export function emptyDiscovery(adapter: Discovery['adapter'], framework: Discovery['framework']): Discovery {
  return {
    schema: 'rewrite-anything/routes@0',
    adapter,
    framework,
    pages: [],
    apiRoutes: [],
    serverActions: [],
    middleware: [],
    components: { total: 0, clientDirective: 0, noDirective: 0 },
    dataLayer: [],
    auth: [],
    runtimeHints: [],
    env: [],
    uploads: [],
    caching: [],
    heavyDeps: [],
    clientApiCalls: [],
    counts: {
      pages: 0,
      apiRoutes: 0,
      apiOperations: 0,
      serverActions: 0,
      middleware: 0,
      serverPages: 0,
      clientPages: 0,
    },
    warnings: [],
  };
}

export function finish(d: Discovery): Discovery {
  const pages = d.pages.filter((p) => !p.special);
  d.counts = {
    pages: pages.length,
    apiRoutes: d.apiRoutes.length,
    apiOperations: d.apiRoutes.reduce((n, r) => n + r.methods.length, 0),
    serverActions: d.serverActions.length,
    middleware: d.middleware.length,
    serverPages: pages.filter(
      (p) => p.rendering === 'server' || p.rendering === 'ssr' || p.rendering === 'ssg',
    ).length,
    clientPages: pages.filter((p) => p.rendering === 'client' || p.rendering === 'static').length,
  };
  d.pages.sort((a, b) => a.route.localeCompare(b.route) || a.file.localeCompare(b.file) || a.line - b.line);
  d.apiRoutes.sort((a, b) => a.route.localeCompare(b.route) || a.file.localeCompare(b.file));
  d.serverActions.sort(byEvidence);
  d.middleware.sort(byEvidence);
  d.runtimeHints.sort(byEvidence);
  d.warnings = [...new Set(d.warnings)].sort();
  return d;
}

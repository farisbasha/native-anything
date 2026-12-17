import fs from 'node:fs';
import path from 'node:path';

import { readText } from '../assess/detect.js';
import {
  AUTH_GUARD,
  allDeps,
  cleanVersion,
  emptyDiscovery,
  finish,
  runtimeOf,
  scanAuth,
  scanCaching,
  scanClientApiCalls,
  scanDataLayer,
  scanEnv,
  scanHeavyDeps,
  scanUploads,
  uploadHits,
} from './common.js';
import type {
  AdapterDetection,
  ApiRoute,
  Discovery,
  FrameworkAdapter,
  HttpMethod,
  PageRoute,
  Param,
  Rendering,
  Runtime,
  ServerAction,
} from './types.js';
import { CODE_EXTS, listFiles, loadSources, manifestLine, type Src } from './util.js';

const VERBS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS'];
const VERB_RE = VERBS.join('|');
const EXTS = [...CODE_EXTS, '.mdx'];
const stripExt = (f: string): string => f.replace(/\.(tsx|ts|jsx|js|mjs|cjs|mdx)$/, '');

/** `[slug]`, `[...rest]`, `[[...rest]]` -> params. */
export function paramsOf(route: string): Param[] {
  const out: Param[] = [];
  for (const m of route.matchAll(/\[\[\.\.\.([^\]]+)\]\]|\[\.\.\.([^\]]+)\]|\[([^\]]+)\]/g))
    out.push(
      m[1]
        ? { name: m[1], kind: 'optional-catch-all' }
        : m[2]
          ? { name: m[2], kind: 'catch-all' }
          : { name: m[3], kind: 'dynamic' },
    );
  return out;
}

const firstDir = (root: string, cands: string[]): string | undefined =>
  cands.find((c) => {
    try {
      return fs.statSync(path.join(root, c)).isDirectory();
    } catch {
      return false;
    }
  });

const isClient = (s: Src): boolean => s.directives().includes('use client');

// -------------------------------------------------------------------------------------------
// route handlers
// -------------------------------------------------------------------------------------------

/** Verbs exported by an App Router `route.ts`. */
export function appHandlerMethods(s: Src): HttpMethod[] {
  const out = new Map<string, number>();
  const add = (m: string, idx: number) => {
    if (VERBS.includes(m) && !out.has(m)) out.set(m, s.lineAt(idx));
  };
  for (const m of s.text.matchAll(new RegExp(`\\bexport\\s+(?:async\\s+)?function\\s+(${VERB_RE})\\b`, 'g')))
    add(m[1], m.index ?? 0);
  for (const m of s.text.matchAll(new RegExp(`\\bexport\\s+(?:const|let|var)\\s+(${VERB_RE})\\b`, 'g')))
    add(m[1], m.index ?? 0);
  for (const m of s.text.matchAll(/\bexport\s*\{([^}]*)\}/g)) {
    const base = (m.index ?? 0) + m[0].indexOf(m[1]);
    for (const part of m[1].matchAll(/([A-Za-z_$][\w$]*)(?:\s+as\s+([A-Za-z_$][\w$]*))?/g))
      add(part[2] ?? part[1], base + (part.index ?? 0));
  }
  for (const m of s.text.matchAll(/\bexport\s+const\s*\{([^}]*)\}\s*=/g)) {
    const base = (m.index ?? 0) + m[0].indexOf(m[1]);
    for (const part of m[1].matchAll(/([A-Za-z_$][\w$]*)\s*(?::|,|$)/g))
      add(part[1], base + (part.index ?? 0));
  }
  return [...out].map(([method, line]) => ({ method, line })).sort(byVerb);
}

const byVerb = (a: HttpMethod, b: HttpMethod): number => VERBS.indexOf(a.method) - VERBS.indexOf(b.method);

/** Verbs a `pages/api` handler checks (`req.method === 'POST'`, `case 'GET':`, next-connect chains). */
export function pagesApiMethods(s: Src): HttpMethod[] {
  const out = new Map<string, number>();
  const add = (m: string, idx: number) => {
    const v = m.toUpperCase();
    if (VERBS.includes(v) && !out.has(v)) out.set(v, s.lineAt(idx));
  };
  for (const m of s.text.matchAll(new RegExp(`\\bmethod\\s*[!=]==?\\s*['"](${VERB_RE})['"]`, 'g')))
    add(m[1], m.index ?? 0);
  for (const m of s.text.matchAll(new RegExp(`['"](${VERB_RE})['"]\\s*[!=]==?\\s*[\\w.]*\\bmethod\\b`, 'g')))
    add(m[1], m.index ?? 0);
  if (/\bswitch\s*\(\s*[\w.]*\bmethod\b/.test(s.text))
    for (const m of s.text.matchAll(new RegExp(`\\bcase\\s+['"](${VERB_RE})['"]\\s*:`, 'g')))
      add(m[1], m.index ?? 0);
  if (/\.includes\(\s*[\w.]*\bmethod\b/.test(s.text))
    for (const m of s.text.matchAll(new RegExp(`['"](${VERB_RE})['"]`, 'g'))) add(m[1], m.index ?? 0);
  if (/next-connect|createRouter\s*\(|\bnc\s*\(/.test(s.text))
    for (const m of s.text.matchAll(
      /\b(?:router|handler|nc|apiRoute|api)\s*\.\s*(get|post|put|patch|delete)\s*\(/g,
    ))
      add(m[1], m.index ?? 0);
  return [...out].map(([method, line]) => ({ method, line })).sort(byVerb);
}

const API_STYLE_TAGS: [string, RegExp][] = [
  ['next-auth', /\bNextAuth\s*\(|from\s+['"]next-auth|\[\.\.\.nextauth\]|\bhandlers\b.*\bauth\b/],
  [
    'graphql',
    /\bApolloServer\b|\bcreateYoga\b|\bgraphqlHTTP\b|apollo-server|graphql-yoga|\bstartServerAndCreateNextHandler\b|from\s+['"]graphql['"]/,
  ],
  ['trpc', /@trpc\/server|\bfetchRequestHandler\b|\bcreateNextApiHandler\b/],
  ['webhook', /\bwebhook/i],
  ['cron', /\bCRON_SECRET\b/],
];

function apiTags(s: Src): string[] {
  return API_STYLE_TAGS.filter(([, re]) => re.test(s.text)).map(([t]) => t);
}

// -------------------------------------------------------------------------------------------
// server actions
// -------------------------------------------------------------------------------------------

export function serverActionsIn(s: Src): ServerAction[] {
  const out: ServerAction[] = [];
  const dirs = s.directives();
  const fileLevel = dirs.includes('use server');
  if (fileLevel) {
    const top = /(['"])use server\1/.exec(s.text);
    const seen = new Set<string>();
    const add = (name: string, idx: number) => {
      if (seen.has(name)) return;
      seen.add(name);
      out.push({ ...s.ev(idx), name, scope: 'file' });
    };
    for (const m of s.text.matchAll(/\bexport\s+(?:async\s+)?function\s+(\w+)/g)) add(m[1], m.index ?? 0);
    for (const m of s.text.matchAll(/\bexport\s+const\s+(\w+)\s*=\s*(?:async\b|\()/g))
      add(m[1], m.index ?? 0);
    for (const m of s.text.matchAll(/\bexport\s+default\s+(?:async\s+)?function\s*(\w*)/g))
      add(m[1] || 'default', m.index ?? 0);
    for (const m of s.text.matchAll(/\bexport\s*\{([^}]*)\}/g))
      for (const part of m[1].matchAll(/([A-Za-z_$][\w$]*)(?:\s+as\s+([A-Za-z_$][\w$]*))?/g))
        add(part[2] ?? part[1], m.index ?? 0);
    if (out.length === 0 && top) out.push({ ...s.ev(top.index), name: '(none exported)', scope: 'file' });
  }
  for (const m of s.text.matchAll(/^[ \t]+(['"])use server\1;?[ \t]*$/gm)) {
    const idx = m.index ?? 0;
    const before = s.text.slice(Math.max(0, idx - 800), idx);
    const names = [
      ...before.matchAll(/(?:async\s+)?function\s+(\w+)\s*\(|(?:const|let)\s+(\w+)\s*=\s*async/g),
    ];
    const last = names[names.length - 1];
    out.push({ ...s.ev(idx), name: last ? (last[1] ?? last[2]) : 'anonymous', scope: 'inline' });
  }
  return out;
}

// -------------------------------------------------------------------------------------------
// the adapter
// -------------------------------------------------------------------------------------------

function nextConfigInfo(root: string): {
  files: string[];
  i18n?: { line: number; file: string };
  output?: string;
} {
  const files = ['next.config.js', 'next.config.mjs', 'next.config.ts', 'next.config.cjs'].filter((f) =>
    fs.existsSync(path.join(root, f)),
  );
  let i18n: { line: number; file: string } | undefined;
  let output: string | undefined;
  for (const f of files) {
    const t = readText(path.join(root, f)) ?? '';
    const m = /^\s*i18n\s*:/m.exec(t);
    if (m) i18n = { file: f, line: t.slice(0, m.index).split('\n').length };
    output = output ?? /\boutput\s*:\s*['"](export|standalone)['"]/.exec(t)?.[1];
  }
  return { files, i18n, output };
}

export const nextjs: FrameworkAdapter = {
  apiVersion: 1,
  id: 'nextjs',
  label: 'Next.js',
  detect(dir: string): AdapterDetection | undefined {
    const deps = allDeps(dir);
    if (!deps.next) return undefined;
    return {
      version: cleanVersion(deps.next),
      evidence: [{ file: 'package.json', line: manifestLine(dir, 'next') }],
    };
  },
  discover(root: string): Discovery {
    const det = nextjs.detect(root);
    const deps = allDeps(root);
    const d = emptyDiscovery(
      { id: 'nextjs', label: 'Next.js', apiVersion: 1 },
      { version: det?.version, routers: [], evidence: det?.evidence ?? [] },
    );
    const appDir = firstDir(root, ['app', 'src/app']);
    const pagesDir = firstDir(root, ['pages', 'src/pages']);
    if (appDir) d.framework.routers.push('app');
    if (pagesDir) d.framework.routers.push('pages');
    if (!appDir && !pagesDir) d.warnings.push('No app/ or pages/ folder found (also looked in src/).');
    if (appDir && pagesDir)
      d.warnings.push(
        'Both an App Router and a Pages Router folder exist (routes are merged; same URL in both is a build error in Next.js).',
      );

    const rels = listFiles(root, EXTS);
    const srcs = loadSources(root, rels);
    const byRel = new Map(srcs.map((s) => [s.rel, s]));
    const codeSrcs = srcs.filter((s) => CODE_EXTS.some((e) => s.rel.endsWith(e)));

    // ---- middleware
    for (const f of ['middleware', 'src/middleware', 'proxy', 'src/proxy']) {
      const s = CODE_EXTS.map((e) => byRel.get(f + e)).find((x) => x);
      if (!s) continue;
      const matcher: string[] = [];
      const mm = /\bmatcher\s*:\s*(\[[^\]]*\]|['"`][^'"`]*['"`])/.exec(s.text);
      if (mm) for (const x of mm[1].matchAll(/['"`]([^'"`]+)['"`]/g)) matcher.push(x[1]);
      const rt = runtimeOf(s);
      const m =
        /\bexport\s+(?:async\s+)?function\s+(?:middleware|proxy)\b|\bexport\s+(?:const|default)\b/.exec(
          s.text,
        );
      d.middleware.push({
        ...s.ev(m?.index ?? 0),
        matcher,
        runtime: rt?.runtime ?? (f.endsWith('proxy') ? 'node' : 'edge'),
      });
    }

    // ---- App Router
    if (appDir) {
      const inApp = srcs.filter((s) => s.rel.startsWith(`${appDir}/`));
      const layouts = new Map<string, Src>();
      const specials = new Map<string, Set<string>>();
      const slotOf = (rel: string) => rel.split('/').find((x) => x.startsWith('@'));
      for (const s of inApp) {
        const rest = s.rel.slice(appDir.length + 1);
        const dir = path.posix.dirname(rest) === '.' ? '' : path.posix.dirname(rest);
        const base = stripExt(path.posix.basename(rest));
        if (base === 'layout') layouts.set(dir, s);
        if (base === 'loading' || base === 'error' || base === 'not-found' || base === 'global-error') {
          const set = specials.get(dir) ?? new Set<string>();
          set.add(base);
          specials.set(dir, set);
        }
      }
      const segsOf = (dir: string) => (dir ? dir.split('/') : []);
      const routeOf = (dir: string): string | undefined => {
        const out: string[] = [];
        for (const seg of segsOf(dir)) {
          if (seg.startsWith('_')) return undefined; // private folder
          if (/^\(\.{1,3}\)/.test(seg)) return undefined; // intercepting route: a modal view of another page
          if (seg.startsWith('@')) continue; // parallel slot
          if (/^\(.*\)$/.test(seg)) continue; // route group
          out.push(seg);
        }
        return `/${out.join('/')}`;
      };
      let slots = 0;
      const ancestors = (dir: string) => {
        const segs = segsOf(dir);
        return ['', ...segs.map((_, i) => segs.slice(0, i + 1).join('/'))];
      };
      for (const s of inApp) {
        const rest = s.rel.slice(appDir.length + 1);
        const dir = path.posix.dirname(rest) === '.' ? '' : path.posix.dirname(rest);
        const base = stripExt(path.posix.basename(rest));
        const route = routeOf(dir);
        if (route === undefined) continue;
        const rt = runtimeOf(s);
        if (rt) d.runtimeHints.push({ file: s.rel, line: rt.line, runtime: rt.runtime });
        const params = paramsOf(route);
        if (base === 'page' && slotOf(rest)) {
          slots++;
        } else if (base === 'page') {
          const chain = ancestors(dir);
          const lay = chain.map((c) => layouts.get(c)?.rel).filter((x): x is string => !!x);
          const has = (k: string) => chain.some((c) => specials.get(c)?.has(k));
          const client = isClient(s);
          const tags: string[] = [];
          if (has('loading')) tags.push('loading');
          if (has('error')) tags.push('error-boundary');
          if (/\bgenerateStaticParams\b/.test(s.text)) tags.push('static-params');
          if (/\bgenerateMetadata\b|\bexport\s+const\s+metadata\b/.test(s.text)) tags.push('metadata');
          const first = segsOf(dir).find((x) => !/^\(.*\)$/.test(x));
          d.pages.push({
            route,
            file: s.rel,
            line: 1,
            router: 'app',
            params,
            rendering: client ? 'client' : 'server',
            runtime: rt?.runtime ?? 'unknown',
            layouts: lay,
            locale: first === '[locale]' || first === '[lang]' || undefined,
            tags: tags.sort(),
          });
        } else if (base === 'not-found' && dir === '') {
          d.pages.push({
            route,
            file: s.rel,
            line: 1,
            router: 'app',
            params: [],
            rendering: isClient(s) ? 'client' : 'server',
            runtime: rt?.runtime ?? 'unknown',
            layouts: [],
            special: 'not-found',
            tags: [],
          });
        } else if (base === 'route') {
          const detected = appHandlerMethods(s);
          const methods = detected.length ? detected : [{ method: 'ANY', line: 1 }];
          d.apiRoutes.push({
            route,
            file: s.rel,
            line: methods[0].line,
            router: 'app',
            params,
            methods,
            methodsDetected: detected.length > 0,
            runtime: rt?.runtime ?? 'node',
            authHint: AUTH_GUARD.test(s.text) || /from\s+['"][^'"]*\/(?:auth|session)[^'"]*['"]/.test(s.text),
            upload: uploadHits(s).length > 0,
            tags: apiTags(s),
          });
        }
      }
      if (slots)
        d.warnings.push(
          `${slots} parallel route slot page(s) (@folder) are not listed: a slot renders inside another page, it is not a URL.`,
        );
      if (inApp.some((s) => /\/\(\.{1,3}\)/.test(s.rel)))
        d.warnings.push('Intercepting routes ((.)folder) are skipped: they show another page in a modal.');
    }

    // ---- Pages Router
    if (pagesDir) {
      for (const s of srcs.filter((x) => x.rel.startsWith(`${pagesDir}/`))) {
        const rest = stripExt(s.rel.slice(pagesDir.length + 1));
        const segs = rest.split('/');
        const name = segs[segs.length - 1];
        const isApi = segs[0] === 'api';
        if (!isApi && name.startsWith('_')) continue; // _app, _document, _error
        if (!CODE_EXTS.some((e) => s.rel.endsWith(e)) && !s.rel.endsWith('.mdx')) continue;
        const routeSegs = name === 'index' ? segs.slice(0, -1) : segs;
        const route = `/${routeSegs.join('/')}`;
        const params = paramsOf(route);
        const rt = runtimeOf(s);
        if (rt) d.runtimeHints.push({ file: s.rel, line: rt.line, runtime: rt.runtime });
        if (isApi) {
          // OPTIONS / HEAD alone is a CORS preflight check, not the handler's real verbs
          const found = pagesApiMethods(s);
          const detected = found.every((m) => m.method === 'OPTIONS' || m.method === 'HEAD') ? [] : found;
          const def = /\bexport\s+default\b/.exec(s.text);
          const methods = detected.length ? detected : [{ method: 'ANY', line: s.lineAt(def?.index ?? 0) }];
          d.apiRoutes.push({
            route,
            file: s.rel,
            line: methods[0].line,
            router: 'pages',
            params,
            methods,
            methodsDetected: detected.length > 0,
            runtime: rt?.runtime ?? 'node',
            authHint: AUTH_GUARD.test(s.text) || /from\s+['"][^'"]*\/(?:auth|session)[^'"]*['"]/.test(s.text),
            upload: uploadHits(s).length > 0,
            tags: apiTags(s),
          });
          continue;
        }
        const dataFns = ['getServerSideProps', 'getStaticProps', 'getInitialProps']
          .filter((f) => new RegExp(`\\b${f}\\b`).test(s.text))
          .sort();
        const rendering: Rendering = dataFns.includes('getServerSideProps')
          ? 'ssr'
          : dataFns.includes('getStaticProps')
            ? 'ssg'
            : 'client';
        const special = name === '404' ? 'not-found' : name === '500' ? 'error' : undefined;
        d.pages.push({
          route,
          file: s.rel,
          line: 1,
          router: 'pages',
          params,
          rendering,
          runtime: rt?.runtime ?? 'unknown',
          layouts: [],
          special,
          dataFns: dataFns.length ? dataFns : undefined,
          tags: [],
        });
      }
    }

    // ---- server actions, components
    for (const s of codeSrcs) d.serverActions.push(...serverActionsIn(s));
    for (const s of srcs.filter(
      (x) => /\.(tsx|jsx)$/.test(x.rel) && !/(^|\/)(?:app\/(?:.*\/)?route|pages\/api\/)/.test(x.rel),
    )) {
      d.components.total++;
      if (isClient(s)) d.components.clientDirective++;
      else d.components.noDirective++;
    }

    // ---- cross-cutting
    d.dataLayer = scanDataLayer(root, codeSrcs, deps);
    d.auth = scanAuth(root, codeSrcs, deps);
    d.caching = scanCaching(codeSrcs);
    d.env = scanEnv(root, codeSrcs);
    d.uploads = scanUploads(codeSrcs);
    d.heavyDeps = scanHeavyDeps(root, deps);
    d.clientApiCalls = scanClientApiCalls(
      codeSrcs.filter(
        (s) =>
          isClient(s) ||
          /^(pages|src\/pages|components|src\/components|hooks|src\/hooks|lib|src\/lib|src\/utils|utils)\//.test(
            s.rel,
          ),
      ),
    );
    // dataLayer graphql: api routes tagged graphql count as a GraphQL server even without a dep hit
    if (
      d.apiRoutes.some((r) => r.tags.includes('graphql')) &&
      !d.dataLayer.some((c) => c.kind === 'graphql')
    ) {
      const r = d.apiRoutes.find((x) => x.tags.includes('graphql')) as ApiRoute;
      d.dataLayer.push({ kind: 'graphql', evidence: [{ file: r.file, line: r.line }], count: 1 });
    }
    const cfg = nextConfigInfo(root);
    if (cfg.output === 'export')
      d.warnings.push(
        'next.config sets output: "export" (static export): API routes and server actions do not exist in the build.',
      );
    const intl = deps['next-intl']
      ? 'next-intl'
      : deps['next-i18next']
        ? 'next-i18next'
        : deps['react-i18next']
          ? 'react-i18next'
          : undefined;
    if (cfg.i18n)
      d.i18n = { kind: 'next.config i18n', evidence: [{ file: cfg.i18n.file, line: cfg.i18n.line }] };
    else if (intl)
      d.i18n = { kind: intl, evidence: [{ file: 'package.json', line: manifestLine(root, intl) }] };
    else if (d.pages.some((p) => p.locale))
      d.i18n = {
        kind: 'locale segment',
        evidence: [{ file: (d.pages.find((p) => p.locale) as PageRoute).file, line: 1 }],
      };
    d.framework.bundler = /--turbo|turbopack/i.test(readText(path.join(root, 'package.json')) ?? '')
      ? 'turbopack'
      : undefined;
    d.pages.sort((a, b) => a.route.localeCompare(b.route));
    // line numbers of pages: first line is honest ("the file"); the default export line is more useful
    for (const p of d.pages) {
      const s = byRel.get(p.file);
      const m = s && /\bexport\s+default\b/.exec(s.text);
      if (s && m) p.line = s.lineAt(m.index);
    }
    const rtOfRoute = (file: string): Runtime | undefined =>
      d.runtimeHints.find((h) => h.file === file)?.runtime;
    for (const r of d.apiRoutes) r.runtime = rtOfRoute(r.file) ?? r.runtime;
    return finish(d);
  },
};

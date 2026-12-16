import fs from 'node:fs';
import path from 'node:path';

import { readText } from '../assess/detect.js';
import {
  allDeps,
  cleanVersion,
  emptyDiscovery,
  finish,
  scanAuth,
  scanCaching,
  scanClientApiCalls,
  scanDataLayer,
  scanEnv,
  scanHeavyDeps,
  scanUploads,
} from './common.js';
import type { AdapterDetection, Discovery, Evidence, FrameworkAdapter, PageRoute, Param } from './types.js';
import { CODE_EXTS, listFiles, loadSources, manifestLine, matchBracket, type Src, splitTop } from './util.js';

type RouterKind = PageRoute['router'];

interface RNode {
  path?: string;
  index: boolean;
  component?: string;
  lazyFile?: string;
  loader: boolean;
  action: boolean;
  hasElement: boolean;
  children: RNode[];
  at: Evidence;
  src: Src;
}

// -------------------------------------------------------------------------------------------
// react-router object routes: createBrowserRouter([...]), useRoutes([...]), RouteObject[]
// -------------------------------------------------------------------------------------------

const unquote = (v: string): string | undefined => {
  const m = /^\s*(['"`])((?:\\.|(?!\1).)*)\1\s*$/s.exec(v);
  return m ? m[2] : undefined;
};

function parseObjectRoute(s: Src, from: number, to: number, depth: number): RNode | undefined {
  const open = s.text.indexOf('{', from);
  if (open < 0 || open >= to || depth > 12) return undefined;
  const close = matchBracket(s.text, open);
  if (close < 0) return undefined;
  const node: RNode = {
    index: false,
    loader: false,
    action: false,
    hasElement: false,
    children: [],
    at: s.ev(open),
    src: s,
  };
  let looksLikeRoute = false;
  for (const [a, b] of splitTop(s.text, open + 1, close - 1)) {
    const chunk = s.text.slice(a, b);
    const km = /^\s*(?:(['"])([\w$]+)\1|([\w$]+))\s*:\s*/.exec(chunk);
    if (!km) continue;
    const key = km[2] ?? km[3];
    const vStart = a + km[0].length;
    const value = s.text.slice(vStart, b).trim();
    if (key === 'path') {
      const u = unquote(value);
      if (u !== undefined) {
        node.path = u;
        looksLikeRoute = true;
      }
    } else if (key === 'index') {
      node.index = value === 'true';
      looksLikeRoute = looksLikeRoute || node.index;
    } else if (key === 'element') {
      node.hasElement = true;
      const m = /^<\s*([A-Z][\w.]*)/.exec(value);
      if (m) node.component = m[1];
    } else if (key === 'Component') {
      node.hasElement = true;
      node.component = value.replace(/\W.*$/, '');
    } else if (key === 'lazy') {
      node.hasElement = true;
      const m = /import\(\s*['"]([^'"]+)['"]\s*\)/.exec(value);
      if (m) node.lazyFile = m[1];
    } else if (key === 'loader') node.loader = true;
    else if (key === 'action') node.action = true;
    else if (key === 'children' && value.startsWith('[')) {
      const arrEnd = matchBracket(s.text, vStart + s.text.slice(vStart).indexOf('['));
      const arrStart = vStart + s.text.slice(vStart).indexOf('[');
      if (arrEnd > 0)
        for (const [ca, cb] of splitTop(s.text, arrStart + 1, arrEnd - 1)) {
          const child = parseObjectRoute(s, ca, cb, depth + 1);
          if (child) node.children.push(child);
        }
    }
  }
  return looksLikeRoute || node.children.length || node.hasElement ? node : undefined;
}

function parseRouteArray(s: Src, openIdx: number): RNode[] {
  const end = matchBracket(s.text, openIdx);
  if (end < 0) return [];
  const out: RNode[] = [];
  for (const [a, b] of splitTop(s.text, openIdx + 1, end - 1)) {
    const n = parseObjectRoute(s, a, b, 0);
    if (n) out.push(n);
  }
  return out;
}

// -------------------------------------------------------------------------------------------
// JSX routes: <Route path="/x" element={<X />}> ... </Route>  (react-router, wouter)
// -------------------------------------------------------------------------------------------

function readTag(t: string, i: number): { end: number; selfClosing: boolean } | undefined {
  let depth = 0;
  let k = i + 1;
  while (k < t.length) {
    const ch = t[k];
    if (ch === '"' || ch === "'") {
      k++;
      while (k < t.length && t[k] !== ch && t[k] !== '\n') k++;
    } else if (ch === '`') {
      const e = matchTemplate(t, k);
      k = e;
      continue;
    } else if (ch === '{') depth++;
    else if (ch === '}') depth--;
    else if (ch === '>' && depth === 0) return { end: k + 1, selfClosing: t[k - 1] === '/' };
    k++;
  }
  return undefined;
}

function matchTemplate(t: string, i: number): number {
  i++;
  while (i < t.length && t[i] !== '`') i += t[i] === '\\' ? 2 : 1;
  return i + 1;
}

function attr(tag: string, name: string): string | undefined {
  const re = new RegExp(
    `\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|\\{\\s*(?:"([^"]*)"|'([^']*)'|\`([^\`]*)\`)\\s*\\})`,
  );
  const m = re.exec(tag);
  return m ? (m[1] ?? m[2] ?? m[3] ?? m[4] ?? m[5]) : undefined;
}

function parseJsxRoutes(s: Src): RNode[] {
  const roots: RNode[] = [];
  const stack: RNode[] = [];
  const re = /<\s*(\/)?\s*Route\b/g;
  for (let m = re.exec(s.text); m; m = re.exec(s.text)) {
    if (m[1]) {
      stack.pop();
      continue;
    }
    const tagEnd = readTag(s.text, m.index);
    if (!tagEnd) continue;
    const tag = s.text.slice(m.index, tagEnd.end);
    const node: RNode = {
      path: attr(tag, 'path'),
      index: /\bindex\b(?!\s*=\s*\{?\s*false)/.test(
        tag.replace(/\b(?:path|element|component|Component)\s*=\s*(?:\{[\s\S]*?\}|"[^"]*"|'[^']*')/g, ''),
      ),
      loader: /\bloader\s*=/.test(tag),
      action: /\baction\s*=/.test(tag),
      hasElement: /\b(?:element|Component|component|render|lazy)\s*=/.test(tag),
      children: [],
      at: s.ev(m.index),
      src: s,
    };
    const el = /\belement\s*=\s*\{\s*<\s*([A-Z][\w.]*)/.exec(tag);
    const cm = /\b(?:Component|component)\s*=\s*\{\s*([A-Z][\w.]*)/.exec(tag);
    node.component = el?.[1] ?? cm?.[1];
    const parent = stack[stack.length - 1];
    if (parent) parent.children.push(node);
    else roots.push(node);
    if (!tagEnd.selfClosing) stack.push(node);
    re.lastIndex = tagEnd.end;
  }
  return roots;
}

// -------------------------------------------------------------------------------------------
// flattening and the adapter
// -------------------------------------------------------------------------------------------

function join(parent: string, p: string | undefined): string {
  if (!p) return parent || '/';
  if (p.startsWith('/')) return p;
  const base = parent === '/' ? '' : parent;
  return `${base}/${p}`.replace(/\/+/g, '/');
}

const paramsOfPath = (route: string): Param[] => {
  const out: Param[] = [];
  for (const m of route.matchAll(/:([A-Za-z_]\w*)(\?)?|\*([A-Za-z_]\w*)?/g))
    out.push(
      m[1]
        ? { name: m[1], kind: m[2] ? 'optional-catch-all' : 'dynamic' }
        : { name: m[3] ?? 'splat', kind: 'catch-all' },
    );
  return out.map((p) => (p.kind === 'optional-catch-all' ? { name: p.name, kind: 'dynamic' as const } : p));
};

function resolveImport(root: string, from: string, spec: string): string | undefined {
  let base: string;
  if (spec.startsWith('.')) base = path.posix.join(path.posix.dirname(from), spec);
  else if (spec.startsWith('@/') || spec.startsWith('~/')) base = `src/${spec.slice(2)}`;
  else return undefined;
  for (const e of ['', ...CODE_EXTS, ...CODE_EXTS.map((x) => `/index${x}`)]) {
    const f = base + e;
    try {
      if (fs.statSync(path.join(root, f)).isFile()) return f;
    } catch {
      /* next */
    }
  }
  return undefined;
}

function importMap(s: Src): Map<string, string> {
  const out = new Map<string, string>();
  for (const m of s.text.matchAll(/\bimport\s+([\w$]+)\s*(?:,\s*\{[^}]*\})?\s*from\s*['"]([^'"]+)['"]/g))
    out.set(m[1], m[2]);
  for (const m of s.text.matchAll(/\bimport\s*(?:[\w$]+\s*,\s*)?\{([^}]*)\}\s*from\s*['"]([^'"]+)['"]/g))
    for (const part of m[1].split(',')) {
      const nm = /(?:(\w+)\s+as\s+)?(\w+)\s*$/.exec(part.trim());
      if (nm) out.set(nm[2], m[2]);
    }
  for (const m of s.text.matchAll(
    /\b(?:const|let)\s+([\w$]+)\s*=\s*(?:React\.)?lazy\(\s*\(\)\s*=>\s*import\(\s*['"]([^'"]+)['"]/g,
  ))
    out.set(m[1], m[2]);
  return out;
}

export const reactWeb: FrameworkAdapter = {
  apiVersion: 1,
  id: 'react-web',
  label: 'React (web)',
  detect(dir: string): AdapterDetection | undefined {
    const deps = allDeps(dir);
    if (!deps.react || deps.next || deps['react-native'] || deps.expo) return undefined;
    return {
      version: cleanVersion(deps.react),
      evidence: [{ file: 'package.json', line: manifestLine(dir, 'react') }],
    };
  },
  discover(root: string): Discovery {
    const det = reactWeb.detect(root);
    const deps = allDeps(root);
    const bundler = deps.vite
      ? 'vite'
      : deps['react-scripts']
        ? 'create-react-app'
        : deps.parcel
          ? 'parcel'
          : deps.webpack
            ? 'webpack'
            : undefined;
    const routerLib: RouterKind | undefined =
      deps['react-router-dom'] || deps['react-router']
        ? 'react-router'
        : deps.wouter
          ? 'wouter'
          : deps['@tanstack/react-router']
            ? 'tanstack-file'
            : undefined;
    const d = emptyDiscovery(
      { id: 'react-web', label: 'React (web)', apiVersion: 1 },
      {
        version: det?.version,
        routers: routerLib ? [routerLib] : [],
        bundler,
        evidence: det?.evidence ?? [],
      },
    );
    const rels = listFiles(root, [...CODE_EXTS]);
    const srcs = loadSources(root, rels);
    const rendering = 'client' as const;

    const pushNodes = (nodes: RNode[], parent: string, router: RouterKind, layoutOnly: boolean) => {
      for (const n of nodes) {
        const full = n.index ? join(parent, undefined) : join(parent, n.path);
        if (n.children.length) {
          pushNodes(n.children, full, router, true);
          continue;
        }
        if (n.path === undefined && !n.index && !n.hasElement) continue;
        const map = importMap(n.src);
        const spec = n.lazyFile ?? (n.component ? map.get(n.component.split('.')[0]) : undefined);
        const componentFile = spec ? resolveImport(root, n.src.rel, spec) : undefined;
        const dataFns = [n.loader ? 'loader' : '', n.action ? 'action' : ''].filter(Boolean);
        d.pages.push({
          route: full,
          file: n.at.file,
          line: n.at.line,
          router,
          params: paramsOfPath(full),
          rendering,
          runtime: 'unknown',
          layouts: [],
          component: n.component,
          componentFile,
          dataFns: dataFns.length ? dataFns : undefined,
          tags: n.path === '*' ? ['not-found'] : layoutOnly && n.index ? ['index'] : [],
        });
      }
    };

    // react-router object routes
    const objFiles = srcs.filter((s) =>
      /\bcreate(?:Browser|Hash|Memory|Static)Router\s*\(|\buseRoutes\s*\(|\bRouteObject\s*\[\]|\bcreateRoutesFromElements\b|\bRouterProvider\b/.test(
        s.text,
      ),
    );
    const declared = new Map<string, { s: Src; at: number }>();
    for (const s of srcs)
      for (const m of s.text.matchAll(/\b(?:const|let|var)\s+([\w$]+)\s*(?::\s*[\w.<>[\]]+\s*)?=\s*\[/g))
        if (
          /\bpath\s*:|\bindex\s*:/.test(s.text.slice(m.index ?? 0, (m.index ?? 0) + 400)) &&
          !declared.has(m[1])
        )
          declared.set(m[1], { s, at: (m.index ?? 0) + m[0].length - 1 });
    const seenArrays = new Set<string>();
    const objectArrays: { s: Src; at: number }[] = [];
    for (const s of objFiles) {
      for (const m of s.text.matchAll(
        /\b(?:create(?:Browser|Hash|Memory|Static)Router|useRoutes)\s*\(\s*(\[|[\w$]+)/g,
      )) {
        const arg = m[1];
        if (arg === '[') objectArrays.push({ s, at: (m.index ?? 0) + m[0].length - 1 });
        else {
          const dec = declared.get(arg);
          if (dec) objectArrays.push(dec);
        }
      }
      for (const m of s.text.matchAll(/\bRouteObject\s*\[\]\s*=\s*\[/g))
        objectArrays.push({ s, at: (m.index ?? 0) + m[0].length - 1 });
    }
    for (const a of objectArrays) {
      const key = `${a.s.rel}:${a.at}`;
      if (seenArrays.has(key)) continue;
      seenArrays.add(key);
      const nodes = parseRouteArray(a.s, a.at);
      if (nodes.length === 0)
        d.warnings.push(`Could not read the route array in ${a.s.rel}:${a.s.lineAt(a.at)}.`);
      pushNodes(nodes, '', 'react-router', false);
    }

    // JSX routes
    for (const s of srcs.filter((x) => /<\s*Route\b/.test(x.text) && /\.(tsx|jsx|js)$/.test(x.rel))) {
      pushNodes(parseJsxRoutes(s), '', routerLib === 'wouter' ? 'wouter' : 'react-router', false);
    }

    // TanStack Router file-based routes
    if (deps['@tanstack/react-router']) {
      for (const s of srcs.filter((x) => /(^|\/)routes\//.test(x.rel))) {
        const m = /\bcreate(?:Lazy)?FileRoute\(\s*['"]([^'"]+)['"]/.exec(s.text);
        if (!m) continue;
        d.pages.push({
          route: m[1],
          file: s.rel,
          line: s.lineAt(m.index),
          router: 'tanstack-file',
          params: paramsOfPath(m[1].replace(/\$(\w+)/g, ':$1')),
          rendering,
          runtime: 'unknown',
          layouts: [],
          dataFns: /\bloader\s*:/.test(s.text) ? ['loader'] : undefined,
          tags: [],
        });
      }
    }

    // no router found: page-like folders, clearly marked as a guess
    if (d.pages.length === 0) {
      const guesses = srcs.filter((s) => /^src\/(pages|screens|views|routes)\/[^/]+\.(tsx|jsx)$/.test(s.rel));
      for (const s of guesses) {
        const name = path.posix.basename(s.rel).replace(/\.(tsx|jsx)$/, '');
        const dm = /\bexport\s+default\b|\bexport\s+(?:function|const)\s+\w+/.exec(s.text);
        d.pages.push({
          route: `?${name}`,
          file: s.rel,
          line: dm ? s.lineAt(dm.index) : 1,
          router: 'heuristic',
          params: [],
          rendering,
          runtime: 'unknown',
          layouts: [],
          component: name,
          componentFile: s.rel,
          heuristic: true,
          tags: [],
        });
      }
      d.warnings.push(
        guesses.length
          ? 'No router found. Files under a pages/screens/views folder are listed as screens (route unknown, marked heuristic): the app probably switches views with state.'
          : 'No router found and no pages/screens/views folder: no screens listed.',
      );
    }

    // dedupe same route+file (a router reused by two files)
    const seen = new Set<string>();
    d.pages = d.pages.filter((p) => {
      const k = `${p.route}|${p.file}|${p.line}`;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });

    d.components.total = srcs.filter((s) => /\.(tsx|jsx)$/.test(s.rel)).length;
    d.components.noDirective = d.components.total;
    d.dataLayer = scanDataLayer(root, srcs, deps);
    d.auth = scanAuth(root, srcs, deps);
    d.caching = scanCaching(srcs);
    d.env = scanEnv(root, srcs);
    d.uploads = scanUploads(srcs);
    d.heavyDeps = scanHeavyDeps(root, deps);
    d.clientApiCalls = scanClientApiCalls(srcs);
    const html = readText(path.join(root, 'index.html'));
    if (!html && bundler === 'vite') d.warnings.push('Vite project without index.html at the root.');
    return finish(d);
  },
};

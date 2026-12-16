import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import { renderCard, renderMarkdown, renderSvg } from '../src/core/assess/render.js';
import {
  ADAPTERS,
  type Discovery,
  discoverRoutes,
  discoveryToOpenApi,
  discoveryToRequests,
  FRAMEWORK_ADAPTER_API,
} from '../src/core/frameworks/index.js';
import { appHandlerMethods, pagesApiMethods, serverActionsIn } from '../src/core/frameworks/nextjs.js';
import { maskComments, matchBracket, Src, splitTop } from '../src/core/frameworks/util.js';
import { loadApiConfig } from '../src/modes/api/config.js';
import { assess } from '../src/modes/app/assess.js';

const repo = path.resolve(import.meta.dirname, '../..');
const fx = (name: string) => path.join(repo, 'test/fixtures/frameworks', name);
const cli = path.join(repo, 'dist/src/cli.js');

/**
 * One fixture per adapter at least. A new adapter must add a line here (the test below fails
 * otherwise): `node --test dist/test/frameworks.test.js` runs just this file.
 */
const FIXTURES: Record<string, string[]> = {
  nextjs: ['next-app-router', 'next-pages-router'],
  'react-web': ['vite-router-app'],
};

const get = (name: string, id?: string): Discovery => {
  const d = discoverRoutes(fx(name), id);
  assert.ok(d, `no adapter for ${name}`);
  return d;
};

describe('adapter conformance (every adapter, every fixture)', () => {
  it('every registered adapter has a fixture and the current interface version', () => {
    for (const a of ADAPTERS) {
      assert.equal(a.apiVersion, FRAMEWORK_ADAPTER_API, a.id);
      assert.ok(
        FIXTURES[a.id]?.length,
        `adapter ${a.id} needs a fixture in test/fixtures/frameworks and a FIXTURES entry`,
      );
      assert.match(a.id, /^[a-z][a-z0-9-]*$/);
    }
  });

  for (const a of ADAPTERS)
    for (const name of FIXTURES[a.id] ?? [])
      describe(`${a.id} on ${name}`, () => {
        const d = a.discover(fx(name));

        it('detects the fixture', () => {
          assert.ok(a.detect(fx(name)));
          assert.equal(d.adapter.id, a.id);
        });

        it('is deterministic (two runs, identical JSON)', () => {
          assert.equal(JSON.stringify(a.discover(fx(name))), JSON.stringify(d));
        });

        it('uses relative posix paths and no absolute or machine specific text', () => {
          const json = JSON.stringify(d);
          assert.ok(!json.includes(fx(name)));
          assert.ok(!/"file":"\//.test(json));
          assert.ok(!json.includes('\\\\'));
        });

        it('every evidence points at a real file and line', () => {
          const evs: { file: string; line: number }[] = [];
          const walkEv = (v: unknown) => {
            if (Array.isArray(v)) v.forEach(walkEv);
            else if (v && typeof v === 'object') {
              const o = v as Record<string, unknown>;
              if (typeof o.file === 'string' && typeof o.line === 'number')
                evs.push({ file: o.file, line: o.line });
              Object.values(o).forEach(walkEv);
            }
          };
          walkEv(d);
          assert.ok(evs.length > 0);
          for (const e of evs) {
            const f = path.join(fx(name), e.file);
            assert.ok(fs.existsSync(f), `${e.file} missing`);
            const lines = fs.readFileSync(f, 'utf8').split('\n').length;
            assert.ok(e.line >= 1 && e.line <= lines, `${e.file}:${e.line} outside 1..${lines}`);
          }
        });

        it('counts match the lists', () => {
          const pages = d.pages.filter((p) => !p.special);
          assert.equal(d.counts.pages, pages.length);
          assert.equal(d.counts.apiRoutes, d.apiRoutes.length);
          assert.equal(
            d.counts.apiOperations,
            d.apiRoutes.reduce((n, r) => n + r.methods.length, 0),
          );
        });
      });
});

describe('Next.js App Router', () => {
  const d = get('next-app-router');

  it('reads version, routers, route groups, params, locale and layouts', () => {
    assert.equal(d.framework.version, '15.1.0');
    assert.deepEqual(d.framework.routers, ['app']);
    const routes = d.pages.filter((p) => !p.special).map((p) => p.route);
    assert.deepEqual(routes, [
      '/[locale]',
      '/blog/[...slug]',
      '/dashboard',
      '/docs/[[...path]]',
      '/form',
      '/products/[id]',
    ]);
    const blog = d.pages.find((p) => p.route === '/blog/[...slug]');
    assert.deepEqual(blog?.params, [{ name: 'slug', kind: 'catch-all' }]);
    assert.deepEqual(d.pages.find((p) => p.route === '/docs/[[...path]]')?.params, [
      { name: 'path', kind: 'optional-catch-all' },
    ]);
    const home = d.pages.find((p) => p.route === '/[locale]');
    assert.equal(home?.locale, true);
    const product = d.pages.find((p) => p.route === '/products/[id]');
    assert.deepEqual(product?.layouts, ['app/layout.tsx', 'app/(shop)/layout.tsx']);
    assert.equal(product?.rendering, 'client');
    assert.equal(blog?.rendering, 'server');
    assert.ok(blog?.tags.includes('static-params'));
    assert.ok(blog?.tags.includes('loading'));
  });

  it('skips private folders, intercepting routes and parallel slots, and says so', () => {
    const files = d.pages.map((p) => p.file);
    assert.ok(
      !files.some((f) => f.includes('_components') || f.includes('(.)modal') || f.includes('@stats')),
    );
    assert.ok(d.warnings.some((w) => w.includes('Intercepting')));
    assert.ok(d.warnings.some((w) => w.includes('parallel route slot')));
    assert.equal(d.pages.find((p) => p.special)?.special, 'not-found');
  });

  it('reads per-verb route handlers in every export style', () => {
    const by = Object.fromEntries(d.apiRoutes.map((r) => [r.route, r.methods.map((m) => m.method)]));
    assert.deepEqual(by['/api/items'], ['GET', 'POST']); // function + `export const POST = auth(...)`
    assert.deepEqual(by['/api/items/[id]'], ['GET', 'DELETE', 'HEAD']); // `export { GET as HEAD }`
    assert.deepEqual(by['/api/auth/[...nextauth]'], ['GET', 'POST']); // `export const { GET, POST } = handlers`
    assert.deepEqual(by['/api/upload'], ['POST']);
    const ping = d.apiRoutes.find((r) => r.route === '/api/ping');
    assert.deepEqual(
      ping?.methods.map((m) => m.method),
      ['ANY'],
    );
    assert.equal(ping?.methodsDetected, false);
  });

  it('flags runtime, auth hints, uploads and library handlers', () => {
    const items = d.apiRoutes.find((r) => r.route === '/api/items');
    assert.equal(items?.runtime, 'edge');
    assert.equal(items?.authHint, true);
    assert.equal(d.apiRoutes.find((r) => r.route === '/api/upload')?.upload, true);
    assert.ok(d.apiRoutes.find((r) => r.route === '/api/auth/[...nextauth]')?.tags.includes('next-auth'));
    assert.deepEqual(
      d.runtimeHints.map((h) => [h.file, h.runtime]),
      [['app/api/items/route.ts', 'edge']],
    );
  });

  it('finds server actions (file level and inline) and middleware', () => {
    assert.deepEqual(
      d.serverActions.map((a) => [a.name, a.scope]),
      [
        ['createPost', 'file'],
        ['deletePost', 'file'],
        ['save', 'inline'],
      ],
    );
    assert.equal(d.middleware.length, 1);
    assert.deepEqual(d.middleware[0].matcher, ['/dashboard/:path*', '/((?!api|_next).*)']);
    assert.equal(d.middleware[0].runtime, 'edge');
  });

  it('finds data layer, auth, caching, env, uploads, i18n and heavy packages', () => {
    const kinds = (l: { kind: string }[]) => l.map((k) => k.kind);
    assert.deepEqual(kinds(d.dataLayer), ['prisma', 'drizzle']);
    const prisma = d.dataLayer[0];
    assert.deepEqual(prisma.detail?.models, ['Post', 'User']);
    assert.equal(prisma.detail?.provider, 'postgresql');
    assert.deepEqual(d.dataLayer[1].detail?.tables, ['users']);
    assert.deepEqual(kinds(d.auth), ['next-auth']);
    assert.ok(kinds(d.caching).includes('revalidateTag'));
    assert.ok(kinds(d.caching).includes('fetch-revalidate'));
    assert.deepEqual(
      d.env.map((e) => [e.name, e.public]),
      [
        ['AUTH_SECRET', false],
        ['DATABASE_URL', false],
        ['NEXT_PUBLIC_SITE_URL', true],
      ],
    );
    assert.equal(d.env[0].declaredIn?.file, '.env.example');
    assert.equal(d.uploads[0].file, 'app/api/upload/route.ts');
    assert.equal(d.i18n?.kind, 'next-intl');
    assert.deepEqual(
      d.heavyDeps.map((h) => h.package),
      ['@radix-ui/*', 'recharts'],
    );
  });

  it('splits client and unmarked components (test files ignored)', () => {
    assert.deepEqual(d.components, { total: 15, clientDirective: 2, noDirective: 13 });
    assert.equal(d.counts.serverPages, 5);
    assert.equal(d.counts.clientPages, 1);
  });
});

describe('Next.js Pages Router', () => {
  const d = get('next-pages-router');

  it('lists pages with rendering mode, skips _app/_document, keeps 404 as special', () => {
    assert.deepEqual(d.framework.routers, ['pages']);
    assert.deepEqual(
      d.pages.map((p) => [p.route, p.rendering, p.special ?? null]),
      [
        ['/', 'ssg', null],
        ['/404', 'client', 'not-found'],
        ['/posts/[id]', 'ssr', null],
        ['/shop', 'client', null],
      ],
    );
    assert.equal(d.counts.pages, 3);
  });

  it('reads verbs of pages/api handlers from switch, comparisons and formidable use', () => {
    const by = Object.fromEntries(d.apiRoutes.map((r) => [r.route, r.methods.map((m) => m.method)]));
    assert.deepEqual(by['/api/users'], ['GET', 'POST']);
    assert.deepEqual(by['/api/users/[id]'], ['DELETE']); // `req.method !== 'DELETE'`
    assert.deepEqual(by['/api/avatar'], ['POST']);
    assert.deepEqual(by['/api/health'], ['ANY']);
    assert.equal(d.apiRoutes.find((r) => r.route === '/api/health')?.methodsDetected, false);
    assert.equal(d.apiRoutes.find((r) => r.route === '/api/avatar')?.upload, true);
    assert.equal(d.apiRoutes.find((r) => r.route === '/api/users/[id]')?.authHint, true);
    assert.ok(d.apiRoutes.find((r) => r.route === '/api/graphql')?.tags.includes('graphql'));
  });

  it('finds i18n config, supabase tables and getStaticProps / getServerSideProps', () => {
    assert.equal(d.i18n?.kind, 'next.config i18n');
    const sb = d.dataLayer.find((k) => k.kind === 'supabase');
    assert.deepEqual(sb?.detail?.tables, ['profiles']);
    assert.deepEqual(
      d.caching.map((k) => k.kind),
      ['getStaticProps', 'getServerSideProps'],
    );
  });
});

describe('React web (Vite + react-router)', () => {
  const d = get('vite-router-app');

  it('reads createBrowserRouter objects, nested children, lazy files and JSX <Route>', () => {
    assert.equal(d.framework.bundler, 'vite');
    assert.deepEqual(d.framework.routers, ['react-router']);
    assert.deepEqual(
      d.pages.map((p) => p.route),
      [
        '/',
        '/admin/*',
        '/admin/users',
        '/login',
        '/old',
        '/products/:id',
        '/settings',
        '/shop',
        '/shop/cart',
      ],
    );
    const product = d.pages.find((p) => p.route === '/products/:id');
    assert.equal(product?.componentFile, 'src/pages/Product.tsx');
    assert.deepEqual(product?.dataFns, ['loader']);
    assert.deepEqual(product?.params, [{ name: 'id', kind: 'dynamic' }]);
    assert.equal(d.pages.find((p) => p.route === '/settings')?.componentFile, 'src/pages/Settings.tsx');
    assert.equal(d.pages.find((p) => p.route === '/')?.componentFile, 'src/pages/Home.tsx');
    assert.deepEqual(d.pages.find((p) => p.route === '/login')?.dataFns, ['action']);
    assert.equal(d.warnings.length, 0);
  });

  it('reports heavy packages, env, client API calls', () => {
    assert.deepEqual(
      d.heavyDeps.map((h) => [h.package, h.category]),
      [
        ['leaflet', 'maps'],
        ['recharts', 'charts'],
      ],
    );
    assert.deepEqual(
      d.env.map((e) => e.name),
      ['VITE_API_URL'],
    );
    assert.deepEqual(
      d.clientApiCalls.map((c) => c.path),
      ['/api/items'],
    );
  });

  it('with no router, lists page-like files as a clearly marked guess', () => {
    const shiyiLike = discoverRoutes(path.join(repo, 'test/fixtures/assess/react-web-no-router'));
    assert.ok(shiyiLike);
    assert.ok(
      shiyiLike.pages.length > 0 && shiyiLike.pages.every((p) => p.heuristic && p.router === 'heuristic'),
    );
    assert.ok(shiyiLike.warnings.some((w) => w.includes('No router found')));
  });
});

describe('parser helpers', () => {
  it('maskComments keeps offsets and leaves strings alone', () => {
    const src = "const a = 'http://x'; // hi\n/* b\nc */ export const GET = 1;";
    const m = maskComments(src);
    assert.equal(m.length, src.length);
    assert.ok(m.includes("'http://x'"));
    assert.ok(!m.includes('hi'));
    assert.equal(m.split('\n').length, 3);
  });

  it('matchBracket and splitTop survive strings, templates and a lone apostrophe in JSX text', () => {
    const t = "[{ a: ')' }, { b: `x${[1,2]}` }, { c: <p>Don't</p> }]";
    assert.equal(matchBracket(t, 0), t.length);
    assert.equal(splitTop(t, 1, t.length - 1).length, 3);
  });

  it('routes in commented-out code are ignored', () => {
    const s = new Src('route.ts', '// export async function POST() {}\nexport async function GET() {}\n');
    assert.deepEqual(
      appHandlerMethods(s).map((m) => m.method),
      ['GET'],
    );
  });

  it('pages api verbs: OPTIONS alone is kept as read, includes() lists count', () => {
    const s = new Src('a.ts', "if (!['GET', 'PUT'].includes(req.method)) return;\n");
    assert.deepEqual(
      pagesApiMethods(s).map((m) => m.method),
      ['GET', 'PUT'],
    );
  });

  it('server actions: only directive lines count, not strings that mention it', () => {
    const s = new Src('a.ts', 'const x = "\'use server\' is a directive";\nexport const y = 1;\n');
    assert.deepEqual(serverActionsIn(s), []);
  });
});

describe('exports for the API corpus', () => {
  const d = get('next-app-router');

  it('OpenAPI 3 skeleton: verbs, path params, source evidence, multipart for uploads', () => {
    const o = discoveryToOpenApi(d, 'fx') as {
      openapi: string;
      paths: Record<string, Record<string, Record<string, unknown>>>;
    };
    assert.equal(o.openapi, '3.0.3');
    assert.deepEqual(Object.keys(o.paths), [
      '/api/auth/{nextauth}',
      '/api/items',
      '/api/items/{id}',
      '/api/ping',
      '/api/upload',
    ]);
    assert.deepEqual(Object.keys(o.paths['/api/items']), ['get', 'post']);
    assert.equal(o.paths['/api/items'].post['x-rwa-source'], 'app/api/items/route.ts:6');
    assert.ok(JSON.stringify(o.paths['/api/upload'].post.requestBody).includes('multipart/form-data'));
    assert.equal(o.paths['/api/ping'].get['x-rwa-methods-unknown'], true);
  });

  it('requests entry: {{vars}}, skips auth-library handlers and multipart uploads, says why', () => {
    const r = discoveryToRequests(d);
    assert.equal(r.entry.kind, 'requests');
    assert.ok(r.entry.requests.some((q) => q.method === 'GET' && q.path === '/api/items/{{id}}'));
    assert.ok(!r.entry.requests.some((q) => q.path.includes('nextauth') || q.path === '/api/upload'));
    assert.deepEqual(r.vars, ['id']);
    assert.equal(r.skipped.length, 2);
  });

  it('the requests entry is a valid corpus source for rewrite-anything.api.json', () => {
    const tmp = fs.mkdtempSync(path.join(process.env.RUNNER_TEMP ?? '/tmp', 'rwa-routes-'));
    try {
      const cfg = path.join(tmp, 'rewrite-anything.api.json');
      fs.writeFileSync(
        cfg,
        JSON.stringify({
          old: { name: 'next', baseUrl: 'http://127.0.0.1:3000', reset: 'true' },
          new: { name: 'express', baseUrl: 'http://127.0.0.1:4000', reset: 'true' },
          corpus: [discoveryToRequests(d).entry],
        }),
      );
      const loaded = loadApiConfig(cfg);
      assert.equal(loaded.corpus[0].kind, 'requests');
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });
});

describe('rwa assess for Next.js and React web', () => {
  it('next app router: counts, split, paths, effort for API and Expo, honest pack status', () => {
    const r = assess(fx('next-app-router'));
    assert.equal(r.project.kind, 'next');
    assert.equal(r.counts.units, 6);
    assert.equal(r.counts.approximate, false);
    assert.equal(r.web?.counts.apiOperations, 9);
    assert.equal(r.web?.counts.serverActions, 3);
    assert.equal(r.web?.counts.clientComponents, 2);
    assert.deepEqual(
      r.effort.map((e) => e.target),
      ['express', 'react-native-expo'],
    );
    assert.ok(r.web?.paths.every((p) => p.proven === false));
    assert.deepEqual(
      r.web?.paths.map((p) => p.id),
      ['next-to-api', 'next-to-expo'],
    );
    assert.ok(r.risks.some((k) => k.package === 'recharts'));
  });

  it('pages router fixture: no client-component line, graphql noted', () => {
    const r = assess(fx('next-pages-router'));
    assert.equal(r.counts.units, 3);
    assert.ok(r.web?.capabilities.dataLayer.includes('graphql'));
    assert.ok(!renderCard(r).includes('without "use client"'));
  });

  it('vite app: routes from the router, Expo estimate with heavy packages, pack react-web-to-expo', () => {
    const r = assess(fx('vite-router-app'));
    assert.equal(r.project.kind, 'react-web');
    assert.equal(r.counts.units, 9);
    assert.equal(r.counts.approximate, false);
    assert.deepEqual(
      r.effort.map((e) => e.target),
      ['react-native-expo'],
    );
    assert.ok(r.risks.some((k) => k.package === 'leaflet' && k.effort === 'hard'));
    assert.equal(r.effort[0].pack?.id, 'react-web-to-expo');
  });

  it('the card, Markdown and SVG all carry the routes and rewrite paths', () => {
    const r = assess(fx('next-app-router'));
    for (const out of [renderCard(r), renderMarkdown(r), renderSvg(r)]) {
      assert.ok(out.includes('/blog/[...slug]') || out.includes('more pages'));
      assert.ok(out.includes('REWRITE PATHS') || out.includes('Rewrite paths'));
    }
    assert.ok(renderMarkdown(r).includes('| api | `/api/items` | GET, POST |'));
    assert.deepEqual(assess(fx('next-app-router')), r);
  });
});

describe('rwa routes (CLI)', () => {
  const run = (...args: string[]) => spawnSync('node', [cli, ...args], { encoding: 'utf8' });

  it('prints a text summary', () => {
    const r = run('routes', fx('next-app-router'));
    assert.equal(r.status, 0);
    assert.ok(r.stdout.includes('API ROUTES'));
    assert.ok(r.stdout.includes('/api/items/[id]'));
  });

  it('--json is the discovery, --openapi and --requests are the corpus helpers', () => {
    const j = JSON.parse(run('routes', fx('next-pages-router'), '--json').stdout);
    assert.equal(j.schema, 'rewrite-anything/routes@0');
    assert.equal(JSON.parse(run('routes', fx('next-pages-router'), '--openapi').stdout).openapi, '3.0.3');
    const req = run('routes', fx('next-pages-router'), '--requests');
    assert.equal(JSON.parse(req.stdout).kind, 'requests');
    assert.ok(req.stderr.includes('chain.vars'));
  });

  it('fails clearly on a folder that is not a supported web project', () => {
    const r = run('routes', path.join(repo, 'test/fixtures/assess/unknown-app'));
    assert.equal(r.status, 1);
    assert.ok(r.stderr.includes('rwa routes reads Next.js and React web routes'), r.stderr);
  });
});

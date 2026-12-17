/**
 * Framework adapters: static route discovery for web frameworks.
 *
 * Public, versioned interface (`FRAMEWORK_ADAPTER_API`). An adapter reads files only: it never runs
 * project code, never installs anything, never touches the network. Everything it reports carries
 * file:line evidence and the output is deterministic (sorted, relative posix paths, no timestamps).
 * To add one, see docs/assess-frameworks.md.
 */
export const FRAMEWORK_ADAPTER_API = 1;
export const DISCOVERY_SCHEMA = 'rewrite-anything/routes@0';

export interface Evidence {
  /** Posix path relative to the discovered project folder. */
  file: string;
  /** 1-based line. */
  line: number;
}

export interface Param {
  name: string;
  kind: 'dynamic' | 'catch-all' | 'optional-catch-all';
}

export type Runtime = 'edge' | 'node' | 'unknown';
export type Rendering = 'server' | 'client' | 'ssr' | 'ssg' | 'static' | 'unknown';

export interface PageRoute extends Evidence {
  /** Route in the framework's own syntax (`/article/[slug]`, `/product/:id`), route groups removed. */
  route: string;
  router: 'app' | 'pages' | 'react-router' | 'wouter' | 'tanstack-file' | 'heuristic';
  params: Param[];
  rendering: Rendering;
  runtime: Runtime;
  /** Layout files that wrap this page, outermost first (Next App Router). */
  layouts: string[];
  /** Component the route renders, when the router names it. */
  component?: string;
  componentFile?: string;
  /** A `[locale]`-style first segment. */
  locale?: boolean;
  /** `not-found` / `error` pages: listed, but not counted as pages. */
  special?: 'not-found' | 'error';
  /** True when the route comes from a guess (a folder of page components, no router found). */
  heuristic?: boolean;
  /** Route has a loader/action (react-router) or getServerSideProps/getStaticProps (Next pages). */
  dataFns?: string[];
  tags: string[];
}

export interface HttpMethod {
  method: string;
  line: number;
}

export interface ApiRoute extends Evidence {
  route: string;
  router: 'app' | 'pages';
  params: Param[];
  /** Verbs the handler answers. `ANY` when the file handles every method and none could be read. */
  methods: HttpMethod[];
  /** False when `methods` is the `ANY` fallback. */
  methodsDetected: boolean;
  runtime: Runtime;
  /** The handler reads a session, token or auth header (a hint, not proof it is protected). */
  authHint: boolean;
  upload: boolean;
  tags: string[];
}

export interface ServerAction extends Evidence {
  name: string;
  /** `file`: the whole file is `"use server"`; `inline`: a function body starts with the directive. */
  scope: 'file' | 'inline';
}

export interface Middleware extends Evidence {
  matcher: string[];
  runtime: Runtime;
}

export interface Capability {
  kind: string;
  /** First entry is the dependency line when there is one. */
  evidence: Evidence[];
  /** Total hits before the evidence list was capped. */
  count: number;
  detail?: Record<string, string | number | string[]>;
}

export interface EnvVar {
  name: string;
  /** Exposed to the browser (`NEXT_PUBLIC_`, `VITE_`, `REACT_APP_`). */
  public: boolean;
  declaredIn?: Evidence;
  uses: Evidence[];
  useCount: number;
}

export interface HeavyDep {
  package: string;
  version: string;
  category: string;
  /** What to look at on the native side. */
  native: string;
  evidence: Evidence;
}

export interface ClientApiCall extends Evidence {
  path: string;
  method?: string;
}

export interface Discovery {
  schema: typeof DISCOVERY_SCHEMA;
  adapter: { id: string; label: string; apiVersion: number };
  framework: { version?: string; routers: string[]; bundler?: string; evidence: Evidence[] };
  pages: PageRoute[];
  apiRoutes: ApiRoute[];
  serverActions: ServerAction[];
  middleware: Middleware[];
  components: { total: number; clientDirective: number; noDirective: number };
  /** ORMs, database clients, GraphQL, tRPC, caches. */
  dataLayer: Capability[];
  auth: Capability[];
  /** `export const runtime` / `config.runtime` per file. */
  runtimeHints: (Evidence & { runtime: Runtime })[];
  env: EnvVar[];
  uploads: Evidence[];
  /** revalidatePath, unstable_cache, fetch cache options, getStaticProps, ... */
  caching: Capability[];
  heavyDeps: HeavyDep[];
  /** Paths the front end calls (fetch/axios with a literal URL). */
  clientApiCalls: ClientApiCall[];
  i18n?: { kind: string; evidence: Evidence[] };
  counts: {
    pages: number;
    apiRoutes: number;
    apiOperations: number;
    serverActions: number;
    middleware: number;
    serverPages: number;
    clientPages: number;
  };
  warnings: string[];
}

export interface AdapterDetection {
  version?: string;
  evidence: Evidence[];
}

/** One framework. Keep `detect` cheap (manifest files only) and `discover` read-only. */
export interface FrameworkAdapter {
  readonly apiVersion: typeof FRAMEWORK_ADAPTER_API;
  /** Stable id: lowercase, used in output and `--framework`. */
  readonly id: string;
  readonly label: string;
  detect(dir: string): AdapterDetection | undefined;
  discover(dir: string): Discovery;
}

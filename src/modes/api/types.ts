/** Shared types for API mode. No logic here. */

export type Side = 'old' | 'new';
export const SIDES: readonly Side[] = ['old', 'new'];

/** Where a variable value is taken from in a response. */
export interface Capture {
  /** Variable name, used as `{{name}}` in later requests. */
  var: string;
  /** `body.a.b[0].c`, `header.location`, `cookie.<name>` (a Set-Cookie value), `match:<regex>` (first group in the body text) or `status`. */
  from: string;
}

export type CorpusSourceKind = 'bruno' | 'postman' | 'openapi' | 'probe' | 'config' | 'command';

/** A multipart/form-data body, built byte for byte by `replay/multipart.ts`. `{{variables}}` work in field values and text files. */
export interface FormSpec {
  fields?: Record<string, string>;
  files?: FormFile[];
  /** Fields sent after the files, in the order written (a Next.js server action needs its root part `0` last). */
  trailingFields?: Record<string, string>;
}

export interface FormFile {
  /** Form field name. */
  field: string;
  filename: string;
  /** Default `application/octet-stream`. */
  contentType?: string;
  /** The file content as text (UTF-8). Exactly one of `text` and `base64`. */
  text?: string;
  /** The file content as base64 (binary). */
  base64?: string;
}

/** What one side sends differently. Every field given replaces the shared one for that side only; the rest stays shared. */
export interface SideOverride {
  method?: string;
  path?: string;
  /** Replaces the shared headers (the config-level `headers` still apply). */
  headers?: Record<string, string>;
  /** `json`, `body` and `form` together replace the shared body as a whole. */
  json?: unknown;
  body?: string;
  contentType?: string | null;
  form?: FormSpec;
}

/** One request of the corpus. Paths, headers and body may contain `{{variables}}`. */
export interface CorpusRequest {
  /** Unique id, `area/name`. Stable across runs and sides. */
  id: string;
  /** Group (folder, tag or first path segment). */
  area: string;
  name: string;
  source: CorpusSourceKind;
  method: string;
  /** Path and query, without the base URL. */
  path: string;
  headers: Record<string, string>;
  /** Raw request body text (JSON unless `contentType` says otherwise). */
  body?: string;
  /** `null` sends no Content-Type even with a body. Default: application/json when there is a body. */
  contentType?: string | null;
  /** A multipart body; replaces `body`. Sets its own Content-Type. */
  form?: FormSpec;
  /** Per-side differences (a rewrite that moves a server action to an explicit route). Not probed. */
  sides?: Partial<Record<Side, SideOverride>>;
  captures: Capture[];
  /** Status the source collection asserted (informational; the old side is the reference). */
  expectStatus?: number;
  /** For generated probes: the request it was derived from and what was changed. */
  probe?: { kind: string; of: string; detail: string };
}

export interface ReadyConfig {
  /** Path to poll after start/reset. Any HTTP response counts as ready. Default `/`. */
  path?: string;
  timeoutMs?: number;
}

export interface SideConfig {
  /** Label used in reports (e.g. `gin`, `express`). */
  name: string;
  baseUrl: string;
  /** Shell commands, run from the config folder. Both sides get RWA_* environment variables. */
  start?: string;
  stop?: string;
  /** Must leave the service running with a fresh, empty database. */
  reset?: string;
  ready?: ReadyConfig;
  env?: Record<string, string>;
}

/** An importer written in any language, spoken to over the command-adapter protocol (docs/contributing/adapters.md). */
export interface CommandSpec {
  /** Shell command line, run from the config folder. Named in the config by the user; never discovered. */
  command: string;
  /** Free-form settings handed to the adapter in every request (`params.options`). */
  options?: Record<string, unknown>;
  /** Per-call timeout in ms (default 60 000). */
  timeoutMs?: number;
}

export type CorpusSource =
  | { kind: 'bruno'; path: string }
  | ({ kind: 'command'; source?: string } & CommandSpec)
  | { kind: 'postman'; path: string; environment?: string }
  | { kind: 'openapi'; path: string }
  | { kind: 'requests'; requests: RequestInput[] };

/** A hand-written request in the config (`kind: "requests"`, role setup). */
export interface RequestInput {
  id?: string;
  method: string;
  path: string;
  headers?: Record<string, string>;
  /** JSON body as an object (serialised) or a raw string. */
  json?: unknown;
  body?: string;
  contentType?: string | null;
  form?: FormSpec;
  sides?: Partial<Record<Side, SideOverride>>;
  captures?: Capture[];
  expectStatus?: number;
}

export interface ProbesConfig {
  enabled: boolean;
  /** Subset of probe kinds; default all. */
  kinds?: string[];
  /** Cap on generated probes per source request. */
  maxPerRequest: number;
}

export interface ChainConfig {
  /** Response keys captured automatically from 2xx JSON bodies (same-named variable). */
  autoCaptureKeys: string[];
  /** Extra variables available to every request. */
  vars: Record<string, string>;
  /** JSON file (relative to the config) of variables, read once when the runs start (after `start`), below `vars`. */
  varsFile?: string;
}

export interface DeterminismConfig {
  /** Value of `{{runId}}` and `{{uid}}`; identical on both sides and in the noise run. */
  runId: string;
  /** Header sent with every request to pin the application clock (if it honours one). */
  clockHeader?: string;
  clock?: string;
  /** Extra env for start/reset commands (seed, fixed time, ...). */
  env: Record<string, string>;
}

export interface BodyNormalise {
  /** Mask values that look like ids / timestamps / tokens / uuids. */
  ids: boolean;
  timestamps: boolean;
  tokens: boolean;
  uuids: boolean;
  /** Replace any string equal to (or containing) a captured variable value by `<var>`. */
  captured: boolean;
  /** Mask the value at these paths (`a.b[].c`, `*`, `**`). */
  mask: string[];
  /** Drop these paths before comparing. */
  ignore: string[];
  /** Sort arrays at path by key(s) before comparing. `by: []` sorts by serialised value. */
  sortArrays: { path: string; by: string[] }[];
  /** Numbers within this absolute difference are equal. */
  floatTolerance: number;
  /** Treat a missing field and `null` as equal. */
  nullEqualsMissing: boolean;
  /** Fields only present in NEW are not a difference. */
  allowExtraFields: boolean;
  /** Switches of registered normalisers beyond the five above (`normalise.body.<id>`), see normalisers/registry.ts. */
  extra?: Record<string, boolean>;
}

export interface NormaliseConfig {
  /** Response headers compared (lowercase names). */
  headers: string[];
  /**
   * Names compared as text after the usual masking, exactly as before the behaviour headers existed: the names the
   * config lists in `normalise.headers`, or `content-type`, `www-authenticate`, `allow`, `location` when it lists
   * none. Every other compared name gets the canonical form of compare/headers.ts. Keeps the change stricter only.
   */
  rawHeaders: string[];
  body: BodyNormalise;
  /** Normalisers written in any language (command-adapter protocol, kind `normaliser`), applied to every body before the rules above. */
  commands?: ({ id: string } & CommandSpec)[];
  /** Group status codes in classes for the error-shape comparison. */
  statusClasses: boolean;
  /**
   * Compare the `Set-Cookie` headers by cookie name and attribute set (HttpOnly, Secure, SameSite, Path, Domain,
   * Max-Age and Expires present or not). Values and dates are masked. Default false.
   */
  cookies: boolean;
}

/** `sqlite`, `postgres`, `mysql`, `command` (raw SQL on stdin) or `adapter` (command-adapter protocol) built in; see db/registry.ts. */
export type DbKind = string;

export interface DbConnection {
  kind: DbKind;
  /** sqlite: database file. */
  path?: string;
  /** postgres/mysql: connection arguments for `psql` / `mysql`, e.g. `-h 127.0.0.1 -U app appdb`. */
  args?: string;
  /** Command prefix, e.g. `docker exec -i rwa-pg`, so the CLI runs where the database is. */
  exec?: string;
  /** kind `command`: reads SQL on stdin, prints a JSON array of row objects. kind `adapter`: the protocol command. */
  command?: string;
  /** kind `adapter`: free-form settings passed to the adapter in every query. */
  options?: Record<string, unknown>;
  timeoutMs?: number;
}

export interface DbSideConfig {
  connection: DbConnection;
  /** Logical table name -> SQL returning the canonical columns of that table. */
  tables: Record<string, string>;
  /** Check name -> SQL returning one number (count of bad rows), run on this side's schema. */
  checks?: Record<string, string>;
}

export type ColumnTreatment = 'ignore' | 'bcrypt-cost' | 'timestamp' | 'presence' | 'lower' | 'trim';

export interface LogicalColumn {
  as?: ColumnTreatment;
  /** Stored values must match this regular expression (null passes). */
  pattern?: string;
  /** Empty string and null are a finding. */
  notEmpty?: boolean;
}

export interface LogicalTable {
  /** Natural key columns (never surrogate ids). */
  key: string[];
  /** Columns left out of the comparison. */
  ignore?: string[];
  columns?: Record<string, LogicalColumn>;
  /** Column whose truthy value marks a soft-deleted row; those rows are reported as retention. */
  softDelete?: string;
}

export interface DbConfig {
  logical: Record<string, LogicalTable>;
  old: DbSideConfig;
  new: DbSideConfig;
  /** Describes the named checks (reported next to the numbers). */
  checks?: Record<string, { description?: string }>;
}

export interface SinksConfig {
  smtp?: { host?: string; port?: number };
  http?: { host?: string; port?: number };
  /** Sinks written in any language (command-adapter protocol); each is started once and drained after every request. */
  commands?: ({ id: string; host?: string } & CommandSpec)[];
  /** Settings of other registered sinks, by id (see sinks/registry.ts). */
  extra?: Record<string, Record<string, unknown>>;
  /** Wait after each request for asynchronous side effects. */
  settleMs: number;
}

export interface RoleConfig {
  name: string;
  /** Requests that create the role's identity and capture its credentials (run per side). */
  setup?: RequestInput[];
  /** Headers sent for this role. Values may use captured variables. */
  headers: Record<string, string>;
}

export interface MatrixConfig {
  enabled: boolean;
  /** Headers that carry credentials; they are removed for the `anon` role. */
  authHeaders: string[];
  methods: string[];
  /**
   * Write methods (POST, PUT, PATCH, DELETE) are tried in isolation: for every endpoint and role the side is
   * reset, the corpus is replayed up to that request, and only then is the role's request sent. State
   * changed by one role never reaches the next trial. Slower (one reset per endpoint and role).
   */
  isolatedWrites: boolean;
}

export interface Waiver {
  id: string;
  /** Finding area (`response`, `db`, `sink`, `permission`) or `*`. */
  area?: string;
  /** Request id (glob with `*`) the waiver applies to, default all. */
  step?: string;
  /** Finding category (`status`, `body`, ...), default all. */
  category?: string;
  /** Substring that must appear in the finding summary. */
  match?: string;
  reason: string;
}

export interface ApiConfig {
  title: string;
  /** Folder the config was loaded from; relative paths resolve against it. */
  root: string;
  outDir: string;
  old: SideConfig;
  new: SideConfig;
  corpus: CorpusSource[];
  /** Headers added to every request that does not set them itself (e.g. `Accept: application/json`). */
  headers: Record<string, string>;
  probes: ProbesConfig;
  chain: ChainConfig;
  determinism: DeterminismConfig;
  normalise: NormaliseConfig;
  db?: DbConfig;
  sinks?: SinksConfig;
  roles: RoleConfig[];
  matrix: MatrixConfig;
  waivers: Waiver[];
  /** How many times OLD is replayed on its own to measure the noise floor (0 = skip, not recommended). */
  noiseRuns: number;
  /** Per-request timeout. */
  timeoutMs: number;
}

/** A side effect captured by a sink while one request ran. */
export interface SinkEvent {
  /** `email` and `http` are built in; command sinks may use any other string. */
  kind: string;
  /** email: recipients; http: request path. */
  to?: string[];
  from?: string;
  subject?: string;
  path?: string;
  method?: string;
  body?: unknown;
  text?: string;
  /** Free-form summary used as the comparison key of an event of another kind. */
  label?: string;
}

/** One request/response pair as recorded on one side. */
export interface Exchange {
  /** Corpus request id. */
  id: string;
  side: Side;
  /** Which run this belongs to: `old`, `new` or `old-noise-1`. */
  run: string;
  method: string;
  /** Resolved path and query as sent. */
  path: string;
  reqHeaders: Record<string, string>;
  reqBody?: string;
  /** 0 when no response was received (see `error`). */
  status: number;
  /** All response headers, lowercase names. */
  headers: Record<string, string>;
  /** Every `Set-Cookie` header, one entry each (compared when `normalise.cookies` is on). */
  setCookies?: string[];
  bodyText: string;
  /** Parsed body when it is JSON. */
  json?: unknown;
  ms: number;
  /** When the response's headers arrived (epoch ms); the reference for absolute dates when it sent no `Date`. */
  receivedAt?: number;
  error?: string;
  /** Variables this request needed but had no value for on this side (the request is a cascade). */
  unresolved: string[];
  /** Variables set by this response (explicit captures and auto-capture). */
  captured: Record<string, string>;
  /** Side effects seen by the sinks while this request ran. */
  effects?: SinkEvent[];
  /** Set for probes: what was changed. */
  probe?: { kind: string; of: string; detail: string };
  expectStatus?: number;
  /** Extra per-request data from hooks (permission matrix cells, ...). */
  extra?: Record<string, unknown>;
}

/** Everything recorded in one run of the corpus against one side from a clean reset. */
export interface RunResult {
  label: string;
  side: Side;
  exchanges: Exchange[];
  /** Variable values at the end of the run. */
  vars: Record<string, string>;
  startedAt: string;
  ms: number;
  /** Data other parts attach (`db` snapshot, `matrix` cells, `sinkLog`). */
  extras: Record<string, unknown>;
}

import fs from 'node:fs';
import path from 'node:path';
import { PLACEHOLDER_HANDLE } from './check.js';
import { findPacksRoot, type PackMode } from './manifest.js';
import type { WantedEntry } from './wanted.js';

const ID_PART = '[a-z0-9]+(?:-[a-z0-9]+)*';
const FRAMEWORK_RE = new RegExp(`^${ID_PART}$`);

/** `<from>-to-<to>` -> { from, to }. Exactly one `-to-` so the split is never a guess. */
export function parsePackId(raw: string): { id: string; from: string; to: string } {
  const id = raw.trim().toLowerCase();
  const parts = id.split('-to-');
  if (parts.length !== 2)
    throw new Error(
      `pack name "${raw}" must look like <from>-to-<to> with exactly one "-to-" (for example expo-to-swiftui)`,
    );
  const [from, to] = parts;
  if (!FRAMEWORK_RE.test(from) || !FRAMEWORK_RE.test(to))
    throw new Error(`pack name "${raw}" may only use lower-case letters, digits and single hyphens`);
  return { id, from, to };
}

/**
 * Product names whose spelling is not "first letter upper case". Keys are one slug word (the text between hyphens);
 * add a line when a pack for a framework shows up with the wrong casing. `rwa new pack` and `rwa new proof` use it
 * for every name they write (pack title, SKILL.md, README, poster, proof title).
 */
export const PRODUCT_NAMES: Readonly<Record<string, string>> = {
  nestjs: 'NestJS',
  fastapi: 'FastAPI',
  swiftui: 'SwiftUI',
  uikit: 'UIKit',
  nextjs: 'Next.js',
  nodejs: 'Node.js',
  vuejs: 'Vue.js',
  emberjs: 'Ember.js',
  solidjs: 'SolidJS',
  sveltekit: 'SvelteKit',
  graphql: 'GraphQL',
  trpc: 'tRPC',
  jquery: 'jQuery',
  javascript: 'JavaScript',
  typescript: 'TypeScript',
  aspnetcore: 'ASP.NET Core',
  dotnet: '.NET',
  ios: 'iOS',
  macos: 'macOS',
  ipados: 'iPadOS',
  watchos: 'watchOS',
  tvos: 'tvOS',
  mongodb: 'MongoDB',
  postgresql: 'PostgreSQL',
  mysql: 'MySQL',
  sqlite: 'SQLite',
  mariadb: 'MariaDB',
  dynamodb: 'DynamoDB',
  htmx: 'htmx',
  rxjs: 'RxJS',
  openapi: 'OpenAPI',
  php: 'PHP',
  api: 'API',
  ui: 'UI',
  sdk: 'SDK',
  jwt: 'JWT',
};

const capitalise = (w: string): string => (w ? w[0].toUpperCase() + w.slice(1) : w);

/** One slug word -> its display name (`nestjs` -> `NestJS`, `react` -> `React`). */
export const displayWord = (w: string): string => PRODUCT_NAMES[w] ?? capitalise(w);

/** `react-native` -> `React Native`, `fastapi` -> `FastAPI`, `nextjs` -> `Next.js` (see PRODUCT_NAMES). */
export const titleCase = (slug: string): string => slug.split('-').map(displayWord).join(' ');

/** An identifier part: plain capitalised words, never the product spelling (`next.js` is not an identifier). */
export const pascalCase = (slug: string): string => slug.split('-').map(capitalise).join('');

/** `Express` -> `an Express`, `Fastify` -> `a Fastify`: the article by sound, good enough for framework names. */
export const withArticle = (word: string): string =>
  `${/^(?!uni|use|uv|uu)[aeiou]/i.test(word) ? 'an' : 'a'} ${word}`;

/** Where the templates live: <package>/templates, both in the repo and in an installed package. */
export function templatesDir(): string {
  const root = path.resolve(import.meta.dirname, '../../../..');
  const dir = path.join(root, 'templates');
  if (!fs.existsSync(dir)) throw new Error(`templates folder not found at ${dir}`);
  return dir;
}

function readTree(dir: string, base = dir): Map<string, string> {
  const out = new Map<string, string>();
  if (!fs.existsSync(dir)) return out;
  for (const e of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) for (const [k, v] of readTree(p, base)) out.set(k, v);
    else out.set(path.relative(base, p).split(path.sep).join('/'), fs.readFileSync(p, 'utf8'));
  }
  return out;
}

function render(text: string, vars: Record<string, string>): string {
  return text.replace(/\{\{(\w+)\}\}/g, (_m, k: string) => {
    if (!(k in vars)) throw new Error(`unknown template variable {{${k}}}`);
    return vars[k];
  });
}

/** Overlay: later layers win. Output paths drop the `.tpl` suffix. */
function renderLayers(layers: string[], vars: Record<string, string>): Map<string, string> {
  const merged = new Map<string, string>();
  for (const layer of layers) for (const [k, v] of readTree(layer)) merged.set(k.replace(/\.tpl$/, ''), v);
  const out = new Map<string, string>();
  for (const [k, v] of merged) out.set(k, render(v, vars));
  return new Map([...out].sort(([a], [b]) => a.localeCompare(b)));
}

function writeAll(dest: string, files: Map<string, string>): void {
  for (const [rel, text] of files) {
    const f = path.join(dest, rel);
    fs.mkdirSync(path.dirname(f), { recursive: true });
    fs.writeFileSync(f, text, { flag: 'wx' });
  }
}

export interface ScaffoldPackOptions {
  name: string;
  mode?: PackMode;
  maintainer?: string;
  /** Folder that holds (or will hold) `packs/`. Default: the repo root found from `cwd`. */
  root?: string;
  cwd?: string;
  /** The packs/wanted.yaml entry with this id: its names, frameworks, mode and sample application fill the pack. */
  wanted?: WantedEntry;
}

export interface ScaffoldResult {
  dir: string;
  files: string[];
}

/** Files a new pack would get, without writing anything (also used by the snapshot test). */
export function renderPack(o: ScaffoldPackOptions): { id: string; files: Map<string, string> } {
  const { id, from, to } = parsePackId(o.name);
  const w = o.wanted?.id === id ? o.wanted : undefined;
  const mode = o.mode ?? (w ? (w.proof === 'api' ? 'api' : 'app') : 'app');
  if (mode !== 'app' && mode !== 'api') throw new Error(`--mode must be app or api (got "${mode}")`);
  const maintainer = o.maintainer?.replace(/^@/, '') || PLACEHOLDER_HANDLE;
  const fromTitle = w?.from.name ?? titleCase(from);
  const toTitle = w?.to.name ?? titleCase(to);
  const vars = {
    id,
    from: w?.from.framework ?? from,
    to: w?.to.framework ?? to,
    fromTitle,
    toTitle,
    fromWithArticle: withArticle(fromTitle),
    title: `${fromTitle} to ${toTitle}`,
    mode,
    maintainer,
  };
  const t = path.join(templatesDir(), 'pack');
  const files = renderLayers([path.join(t, 'common'), path.join(t, mode)], vars);
  if (w) files.set('pack.yaml', fillFromWanted(files.get('pack.yaml') ?? '', w, mode));
  return { id, files };
}

/** pack.yaml with what the wanted entry already knows: real names, web driver, sample application, where it came from. */
function fillFromWanted(text: string, w: WantedEntry, mode: PackMode): string {
  const yamlStr = (v: string) => JSON.stringify(v);
  let out = text.replace(/^(title: .*?)\s+# TODO\(pack\): use the real product names$/m, '$1');
  out = out.replace(/^title: (.*)$/m, (_m, t: string) => `title: ${yamlStr(t)}`);
  if (w.proof === 'web' && mode === 'app') out = out.replace(/^(profiles: .*)$/m, '$1\ndriver: web');
  if (w.sample) {
    out = out.replace(
      /^ {2}licence: .*$/m,
      `  licence: ${w.sample.licence}   # checked when the entry was added; check it again`,
    );
    out = out.replace(/^ {2}source: .*$/m, `  source: ${w.sample.url}`);
  }
  const head = [
    `# From the wanted catalogue (packs/wanted.yaml, entry ${w.id}): ${w.why}`,
    `# Proof: ${w.proof}${w.proof === 'gap' ? ` (not provable with the judge today: ${w.gap})` : ''}. Difficulty ${w.difficulty}: ${w.difficulty_why}`,
    ...(w.note ? [`# Note: ${w.note}`] : []),
  ];
  return `${head.join('\n')}\n${out}`;
}

export function scaffoldPack(o: ScaffoldPackOptions): ScaffoldResult {
  const { id, files } = renderPack(o);
  const cwd = o.cwd ?? process.cwd();
  const root = o.root ? path.resolve(cwd, o.root) : (findPacksRoot(cwd) ?? cwd);
  const dir = path.join(root, 'packs', id);
  if (fs.existsSync(dir)) throw new Error(`${dir} already exists; pick another name or delete it first`);
  writeAll(dir, files);
  return { dir, files: [...files.keys()] };
}

export interface ScaffoldProfileOptions {
  framework: string;
  mode?: 'app' | 'api';
  /** Repository root (needs src/modes). Default: the current folder. */
  root?: string;
  cwd?: string;
}

export function renderProfile(o: ScaffoldProfileOptions): { files: Map<string, string>; testFile: string } {
  const framework = o.framework.trim().toLowerCase();
  if (!FRAMEWORK_RE.test(framework))
    throw new Error(`framework "${o.framework}" may only use lower-case letters, digits and single hyphens`);
  const mode = o.mode ?? 'app';
  if (mode !== 'app' && mode !== 'api') throw new Error(`--mode must be app or api (got "${mode}")`);
  const vars = { framework, pascal: pascalCase(framework), title: titleCase(framework) };
  const t = path.join(templatesDir(), 'profile');
  const files = renderLayers([path.join(t, 'common'), path.join(t, mode)], vars);
  const testFile = `test/profile-${framework}.test.ts`;
  const test = files.get('profile.test.ts');
  files.delete('profile.test.ts');
  if (test) files.set(`../../../../../${testFile}`, test);
  return { files, testFile };
}

export function scaffoldProfile(o: ScaffoldProfileOptions): ScaffoldResult {
  const framework = o.framework.trim().toLowerCase();
  const mode = o.mode ?? 'app';
  const { files } = renderProfile(o);
  const root = path.resolve(o.cwd ?? process.cwd(), o.root ?? '.');
  if (!fs.existsSync(path.join(root, 'src', 'modes')))
    throw new Error(
      `${root} does not look like the rewrite-anything repository (no src/modes): run this from its root`,
    );
  const dir = path.join(root, 'src', 'modes', mode, 'profiles', framework);
  if (fs.existsSync(dir)) throw new Error(`${dir} already exists`);
  writeAll(dir, files);
  return {
    dir,
    files: [...files.keys()].map((k) => path.relative(root, path.join(dir, k)).split(path.sep).join('/')),
  };
}

export interface ScaffoldComparatorOptions {
  id: string;
  /** Repository root (needs src/modes). Default: the current folder. */
  root?: string;
  cwd?: string;
}

const camelCase = (slug: string) => pascalCase(slug).replace(/^./, (c) => c.toLowerCase());

/** Files a new comparator would get: `src/modes/app/<id>/` plus its test in `test/`. */
export function renderComparator(o: ScaffoldComparatorOptions): { id: string; files: Map<string, string> } {
  const id = o.id.trim().toLowerCase();
  if (!FRAMEWORK_RE.test(id))
    throw new Error(`comparator id "${o.id}" may only use lower-case letters, digits and single hyphens`);
  const vars = { id, pascal: pascalCase(id), camel: camelCase(id), title: titleCase(id) };
  const files = renderLayers([path.join(templatesDir(), 'comparator')], vars);
  const test = files.get('comparator.test.ts');
  files.delete('comparator.test.ts');
  if (test) files.set(`../../../../test/comparator-${id}.test.ts`, test);
  return { id, files };
}

export function scaffoldComparator(o: ScaffoldComparatorOptions): ScaffoldResult {
  const { id, files } = renderComparator(o);
  const root = path.resolve(o.cwd ?? process.cwd(), o.root ?? '.');
  if (!fs.existsSync(path.join(root, 'src', 'modes')))
    throw new Error(
      `${root} does not look like the rewrite-anything repository (no src/modes): run this from its root`,
    );
  const dir = path.join(root, 'src', 'modes', 'app', id);
  if (fs.existsSync(dir)) throw new Error(`${dir} already exists`);
  writeAll(dir, files);
  return {
    dir,
    files: [...files.keys()].map((k) => path.relative(root, path.join(dir, k)).split(path.sep).join('/')),
  };
}

export type AdapterScaffoldKind = 'importer' | 'db-adapter' | 'sink' | 'normaliser' | 'detector';
export const ADAPTER_SCAFFOLD_KINDS: readonly AdapterScaffoldKind[] = [
  'importer',
  'db-adapter',
  'sink',
  'normaliser',
  'detector',
];

export interface ScaffoldAdapterOptions {
  kind: AdapterScaffoldKind;
  id: string;
  /** In-repository adapter (registry line, TypeScript, test/) instead of an external command adapter. */
  builtin?: boolean;
  /** External: the folder the adapter folder `<id>/` is created in. Builtin: the repository root. Default: the current folder. */
  root?: string;
  cwd?: string;
  /** For a reproducible copyright year in tests. */
  year?: string;
}

/** Where a built-in adapter of each kind lives in the repository (source folder, test prefix, registry file). */
const BUILTIN: Record<
  AdapterScaffoldKind,
  {
    dir: string;
    testPrefix: string;
    registry: string;
    line: (v: Record<string, string>) => string;
    /** Source folder (default src/modes/api/<dir>) and test folder (default test/api). */
    srcDir?: string;
    testDir?: string;
  }
> = {
  detector: {
    dir: 'detect',
    srcDir: 'src/core/detect/detectors',
    testDir: 'test/detect',
    testPrefix: 'detector',
    registry: 'src/core/detect/registry.ts',
    line: (v) => `${v.camel},  // in the list, plus: import { ${v.camel} } from './detectors/${v.id}.js';`,
  },
  importer: {
    dir: 'corpus',
    testPrefix: 'importer',
    registry: 'src/modes/api/corpus/registry.ts',
    line: (v) =>
      `IMPORTERS.register({ id: '${v.id}', describe: 'TODO', parse: (o, at, p) => ..., load: (src, cfg) => import${v.pascal}(...) })  // also add '${v.id}' to CorpusSourceKind/CorpusSource in types.ts`,
  },
  'db-adapter': {
    dir: 'db',
    testPrefix: 'db-adapter',
    registry: 'src/modes/api/db/registry.ts',
    line: (v) =>
      `DB_ADAPTERS.register(${v.camel}Adapter);  // import { ${v.camel}Adapter } from './${v.id}.js'`,
  },
  sink: {
    dir: 'sinks',
    testPrefix: 'sink',
    registry: 'src/modes/api/sinks/registry.ts',
    line: (v) =>
      `SINK_TYPES.register(${v.camel}SinkType);  // import { ${v.camel}SinkType } from './${v.id}.js'`,
  },
  normaliser: {
    dir: 'normalisers',
    testPrefix: 'normaliser',
    registry: 'src/modes/api/normalisers/builtin.ts',
    line: (v) =>
      `NORMALISERS.register(${v.camel}Normaliser);  // import { ${v.camel}Normaliser } from './${v.id}.js'`,
  },
};

/** Files a new adapter would get (relative to the folder it is written in), without writing anything. */
export function renderAdapter(o: ScaffoldAdapterOptions): {
  id: string;
  files: Map<string, string>;
  registryFile?: string;
  registryLine?: string;
} {
  if (!ADAPTER_SCAFFOLD_KINDS.includes(o.kind))
    throw new Error(`adapter kind must be one of ${ADAPTER_SCAFFOLD_KINDS.join(', ')} (got "${o.kind}")`);
  const id = o.id.trim().toLowerCase();
  if (!FRAMEWORK_RE.test(id))
    throw new Error(`adapter id "${o.id}" may only use lower-case letters, digits and single hyphens`);
  const vars = {
    id,
    pascal: pascalCase(id),
    camel: camelCase(id),
    title: titleCase(id),
    upper: id.toUpperCase().replace(/-/g, '_'),
    year: o.year ?? String(new Date().getFullYear()),
  };
  const t = path.join(templatesDir(), 'adapter', o.kind, o.builtin ? 'builtin' : 'external');
  const rendered = renderLayers([t], vars);
  if (!o.builtin) return { id, files: rendered };
  const b = BUILTIN[o.kind];
  const files = new Map<string, string>();
  for (const [k, v] of rendered) {
    if (k === 'adapter.ts') files.set(`${b.srcDir ?? `src/modes/api/${b.dir}`}/${id}.ts`, v);
    else if (k === 'adapter.test.ts')
      files.set(`${b.testDir ?? 'test/api'}/${b.testPrefix}-${id}.test.ts`, v);
    else if (k === 'fixture/manifest') files.set(`test/fixtures/detect/${id}/${id}.manifest`, v);
    else files.set(k, v);
  }
  return { id, files, registryFile: b.registry, registryLine: b.line(vars) };
}

export function scaffoldAdapter(
  o: ScaffoldAdapterOptions,
): ScaffoldResult & { registryFile?: string; registryLine?: string } {
  const r = renderAdapter(o);
  const root = path.resolve(o.cwd ?? process.cwd(), o.root ?? '.');
  if (o.builtin) {
    if (!fs.existsSync(path.join(root, 'src', 'modes')))
      throw new Error(
        `${root} does not look like the rewrite-anything repository (no src/modes): run this from its root`,
      );
    for (const k of r.files.keys())
      if (fs.existsSync(path.join(root, k))) throw new Error(`${path.join(root, k)} already exists`);
    writeAll(root, r.files);
    return {
      dir: root,
      files: [...r.files.keys()],
      registryFile: r.registryFile,
      registryLine: r.registryLine,
    };
  }
  const dir = path.join(root, r.id);
  if (fs.existsSync(dir)) throw new Error(`${dir} already exists`);
  writeAll(dir, r.files);
  return { dir, files: [...r.files.keys()] };
}

export interface ScaffoldWebProofOptions {
  /** Pack id (`<from>-to-<to>`); the pack must exist in packs/. */
  pack: string;
  /** Folder name under packs/<id>/examples/ (lower-case, digits, hyphens). */
  name: string;
  root?: string;
  cwd?: string;
}

/** `rwa new web-proof <pack-id> <name>`: the folder of a web proof (docs/web-proofs.md), every TODO(proof) marked. */
export function scaffoldWebProof(o: ScaffoldWebProofOptions): ScaffoldResult {
  const { id, from, to } = parsePackId(o.pack);
  if (!FRAMEWORK_RE.test(o.name))
    throw new Error(`proof name "${o.name}" may only use lower-case letters, digits and single hyphens`);
  const cwd = o.cwd ?? process.cwd();
  const root = o.root ? path.resolve(cwd, o.root) : (findPacksRoot(cwd) ?? cwd);
  if (!fs.existsSync(path.join(root, 'packs', id, 'pack.yaml')))
    throw new Error(
      `pack ${id} not found in ${path.join(root, 'packs')}: create it first with \`rwa new pack ${id}\``,
    );
  const dir = path.join(root, 'packs', id, 'examples', o.name);
  if (fs.existsSync(dir)) throw new Error(`${dir} already exists; pick another name or delete it first`);
  const vars = {
    id,
    from,
    to,
    fromTitle: titleCase(from),
    toTitle: titleCase(to),
    title: `${titleCase(from)} to ${titleCase(to)}`,
    name: o.name,
  };
  const files = renderLayers([path.join(templatesDir(), 'web-proof')], vars);
  writeAll(dir, files);
  for (const f of files.keys()) if (f.endsWith('.sh')) fs.chmodSync(path.join(dir, f), 0o755);
  fs.mkdirSync(path.join(dir, 'port'), { recursive: true });
  return { dir, files: [...files.keys()] };
}

import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { findPacksRoot, parseManifest } from './manifest.js';
import { parsePackId, templatesDir, titleCase, withArticle } from './scaffold.js';

/** The folder a new API proof is copied from: complete, small, and proven in hosted CI. */
export const GOLD_PROOF = 'api-express-to-fastify';
/**
 * Not copied: the source's port and results, and everything tied to the source's own port (its planted-defect patches
 * and the config that plants them, its defect and port notes). A planted-defect table is written for the new port.
 */
const SKIP = new Set([
  'port',
  'results',
  'work',
  'node_modules',
  'README.md',
  'planted',
  'planted-bugs.api.json',
  'DEFECTS.md',
  'MAPPING.md',
  'PORT-LOG.md',
]);
const PORT_RANGE = [18200, 18990] as const;
/** Host ports of the rig's own services (databases, mail): a separate range from the two sides' ports. */
const SERVICE_PORT_RANGE = [15200, 15990] as const;
/** A host port in a rig or config: `:15433`, `port=15433`, `-p 15433`, `PORT=18103`, `DB_PORT=15432`. */
const PORT_IN_TEXT = /(?:[:=]|-p\s+|port[= ])(1[0-9]{4})\b/gi;

/** The port's language: `js` runs `node index.js` as is; `ts` compiles inside the image. */
export type ProofLang = 'js' | 'ts';

export interface ScaffoldProofOptions {
  /** Pack id (`<from>-to-<to>`); the pack must exist in packs/ and be an API pack. */
  pack: string;
  /** Proof folder (under examples/) to copy. Default: the gold one. */
  gold?: string;
  /** `ts`: `rig/Dockerfile.new` builds a TypeScript port (`tsc`) inside the image. Default `js`. */
  lang?: ProofLang;
  /** Repository root. Default: found from `cwd`. */
  root?: string;
  cwd?: string;
  /** Test hook: is this host port free right now? Default: tries to bind 127.0.0.1. */
  isFree?: (port: number) => boolean;
}

export interface ScaffoldProofResult {
  dir: string;
  files: string[];
  prefix: string;
  ports: [number, number];
  /** What was renamed: the source's container-name stems (all become `prefix`) and its host ports (old to new). */
  renamed: { stems: string[]; ports: Record<string, number> };
  notes: string[];
}

function walkFiles(dir: string, base = dir, top = true): string[] {
  const out: string[] = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (top && SKIP.has(e.name)) continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...walkFiles(p, base, false));
    else out.push(path.relative(base, p).split(path.sep).join('/'));
  }
  return out.sort();
}

/** True when 127.0.0.1:<port> can be bound right now (a separate process, so this stays synchronous). */
export function portFreeNow(port: number): boolean {
  const code = `const s=require('net').createServer();s.once('error',()=>process.exit(1));s.listen(${port},'127.0.0.1',()=>s.close(()=>process.exit(0)))`;
  return spawnSync(process.execPath, ['-e', code]).status === 0;
}

/** Host ports and container prefixes already used by a proof folder in examples/ (rigs and configs). */
function usedByExamples(examples: string): { ports: Set<number>; prefixes: Set<string> } {
  const ports = new Set<number>();
  const prefixes = new Set<string>();
  for (const d of fs.readdirSync(examples, { withFileTypes: true })) {
    if (!d.isDirectory()) continue;
    const dir = path.join(examples, d.name);
    for (const f of [
      ...(fs.existsSync(dir) ? fs.readdirSync(dir) : []).map((n) => path.join(dir, n)),
      path.join(dir, 'rig', 'rig.sh'),
    ]) {
      if (!fs.existsSync(f) || !fs.statSync(f).isFile() || !/\.(json|sh|env)$/.test(f)) continue;
      const text = fs.readFileSync(f, 'utf8');
      for (const m of text.matchAll(/\b(1[89]\d{3})\b/g)) ports.add(Number(m[1]));
      for (const m of text.matchAll(PORT_IN_TEXT)) ports.add(Number(m[1]));
      for (const m of text.matchAll(/\brwa-([a-z0-9]{1,6})-/g)) prefixes.add(m[1]);
    }
  }
  return { ports, prefixes };
}

/** `express-to-hono` -> `eh`; adds a digit while another proof already uses it. */
export function proofPrefix(from: string, to: string, taken: Set<string>): string {
  const initials = (s: string) =>
    s
      .split('-')
      .map((w) => w[0])
      .join('');
  const base = (initials(from) + initials(to)).slice(0, 5);
  let p = base;
  for (let i = 2; taken.has(p); i++) p = `${base}${i}`;
  return p;
}

export function pickPorts(used: Set<number>, isFree: (p: number) => boolean): [number, number] {
  for (let base = PORT_RANGE[0]; base < PORT_RANGE[1]; base += 10) {
    const pair: [number, number] = [base + 1, base + 2];
    if (pair.some((p) => used.has(p))) continue;
    if (pair.every(isFree)) return pair;
  }
  throw new Error(`no free pair of host ports in ${PORT_RANGE[0]}-${PORT_RANGE[1]}`);
}

/** The first free port of `range` that no proof uses and nothing listens on, skipping `also`. */
function pickOne(
  range: readonly [number, number],
  used: Set<number>,
  isFree: (p: number) => boolean,
): number {
  for (let p = range[0] + 1; p < range[1]; p++) if (!used.has(p) && isFree(p)) return p;
  throw new Error(`no free host port in ${range[0]}-${range[1]}`);
}

/**
 * The container-name stems of a proof folder: the stem of its port image (`rwa-ef` of `rwa-ef-new`), the default of
 * `RWA_RIG_PREFIX`, and the shared stem of the names its rig gives containers (`rwa3` of `rwa3-django`, `rwa3-pg`).
 * A bare `rwa` is never a stem (it would rename unrelated words).
 */
export function containerStems(rigText: string, newImage: string): string[] {
  const out = new Set<string>();
  out.add(newImage.replace(/-new$/, ''));
  for (const m of rigText.matchAll(/RWA_RIG_PREFIX:-([A-Za-z0-9_-]+)\}/g)) out.add(m[1]);
  const names = [
    ...[...rigText.matchAll(/--name\s+"?(rwa[a-z0-9-]*)/g)].map((m) => m[1]),
    ...[...rigText.matchAll(/docker exec -i\s+"?(rwa[a-z0-9-]*)/g)].map((m) => m[1]),
    ...[...rigText.matchAll(/\bNET=(rwa[a-z0-9-]*)/g)].map((m) => m[1]),
  ].filter((n) => n.includes('-'));
  if (names.length) {
    let common = names[0].split('-');
    for (const n of names.slice(1)) {
      const parts = n.split('-');
      let i = 0;
      while (i < common.length && i < parts.length - 1 && common[i] === parts[i]) i++;
      common = common.slice(0, i);
    }
    if (common.length) out.add(common.join('-'));
  }
  return [...out].filter((x) => x && x !== 'rwa').sort((a, b) => b.length - a.length);
}

function render(text: string, vars: Record<string, string>): string {
  return text.replace(/\{\{(\w+)\}\}/g, (_m, k: string) => {
    if (!(k in vars)) throw new Error(`unknown template variable {{${k}}}`);
    return vars[k];
  });
}

/**
 * `rwa new proof <pack-id>`: copy the gold proof folder to examples/api-<id>/ and rewrite every name that must be
 * unique (container prefix, network, image, host ports, config file, proof id). The port itself is not copied.
 */
export function scaffoldProof(o: ScaffoldProofOptions): ScaffoldProofResult {
  const lang: ProofLang = o.lang ?? 'js';
  if (lang !== 'js' && lang !== 'ts') throw new Error(`--lang must be js or ts (got "${lang}")`);
  const cwd = o.cwd ?? process.cwd();
  const root = o.root ? path.resolve(cwd, o.root) : findPacksRoot(cwd);
  if (!root || !fs.existsSync(path.join(root, 'examples')))
    throw new Error('run this from the rewrite-anything repository (no packs/ and examples/ folders found)');
  const { id, from, to } = parsePackId(o.pack);
  const packDir = path.join(root, 'packs', id);
  if (!fs.existsSync(path.join(packDir, 'pack.yaml')))
    throw new Error(`packs/${id} does not exist: run \`rwa new pack ${id} --mode api\` first`);
  const parsed = parseManifest(fs.readFileSync(path.join(packDir, 'pack.yaml'), 'utf8'));
  if (!parsed.ok)
    throw new Error(
      `packs/${id}/pack.yaml is invalid: ${parsed.errors[0]} (run \`rwa pack check packs/${id}\`)`,
    );
  if (parsed.manifest.mode !== 'api')
    throw new Error(
      `packs/${id} is an app-mode pack; proof folders are for API packs (rwa new pack ... --mode api)`,
    );

  const goldName = o.gold ?? GOLD_PROOF;
  const goldDir = path.join(root, 'examples', goldName);
  if (!fs.existsSync(path.join(goldDir, 'proof.json')))
    throw new Error(`examples/${goldName}/proof.json not found`);
  const dest = path.join(root, 'examples', `api-${id}`);
  if (fs.existsSync(dest)) throw new Error(`${path.relative(root, dest)} already exists`);

  const gold = JSON.parse(fs.readFileSync(path.join(goldDir, 'proof.json'), 'utf8')) as {
    id: string;
    title: string;
    config: string;
    newImage: string;
    stack?: { id: string }[];
  };
  const [goldFrom, goldTo] = gold.id.split('-to-');
  const goldPrefix = gold.newImage.replace(/-new$/, '');
  const goldCfg = JSON.parse(fs.readFileSync(path.join(goldDir, gold.config), 'utf8')) as {
    old: { baseUrl: string };
    new: { baseUrl: string };
  };
  // `http://127.0.0.1:18091`, or a rig that lets the port be overridden: `http://127.0.0.1:${RWA_RIG_PORT_OLD:-18191}`
  const goldPorts = [goldCfg.old.baseUrl, goldCfg.new.baseUrl].map((u) => {
    const m = /:(?:\$\{[A-Za-z_]+:-)?(\d{2,5})\}?(?:\/|$)/.exec(u);
    if (!m) throw new Error(`examples/${goldName}/${gold.config}: no port in baseUrl ${u}`);
    return Number(m[1]);
  });

  const used = usedByExamples(path.join(root, 'examples'));
  const short = proofPrefix(from, to, used.prefixes);
  const prefix = `rwa-${short}`;
  const isFree = o.isFree ?? portFreeNow;
  const ports = pickPorts(used.ports, isFree);
  const config = `${from}-vs-${to}.api.json`;

  // every name and host port the source folder owns gets one of the new proof's own
  const rigFile = path.join(goldDir, 'rig', 'rig.sh');
  const rigText = fs.existsSync(rigFile) ? fs.readFileSync(rigFile, 'utf8') : '';
  const stems = [...new Set([goldPrefix, ...containerStems(rigText, gold.newImage)])].sort(
    (a, b) => b.length - a.length,
  );
  const portMap = new Map<number, number>([
    [goldPorts[0], ports[0]],
    [goldPorts[1], ports[1]],
  ]);
  const taken = new Set([...used.ports, ...ports]);
  const sourceText = walkFiles(goldDir)
    .filter((r) => /\.(json|sh|env|py|ya?ml)$|Dockerfile/.test(r))
    .map((r) => fs.readFileSync(path.join(goldDir, r), 'utf8'))
    .join('\n');
  for (const m of sourceText.matchAll(PORT_IN_TEXT)) {
    const p = Number(m[1]);
    if (portMap.has(p)) continue;
    const range = p >= 18000 ? PORT_RANGE : SERVICE_PORT_RANGE;
    const n = pickOne(range, taken, isFree);
    taken.add(n);
    portMap.set(p, n);
  }
  const esc = (x: string) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const rename = (text: string) => {
    let t = text;
    for (const st of stems) t = t.replace(new RegExp(`(?<![A-Za-z0-9_])${esc(st)}(?=-|\\b)`, 'g'), prefix);
    for (const [a, b] of portMap) t = t.replace(new RegExp(`(?<!\\d)${a}(?!\\d)`, 'g'), String(b));
    return t;
  };

  const files = new Map<string, string | Buffer>();
  for (const rel of walkFiles(goldDir)) {
    if (rel === 'proof.json') continue;
    const buf = fs.readFileSync(path.join(goldDir, rel));
    if (rel === gold.config) continue;
    let text = buf.toString('utf8');
    if (text.includes('\0')) {
      files.set(rel, buf);
      continue;
    }
    text = rename(text).replaceAll(gold.config, config);
    files.set(rel, text);
  }

  let cfgText = fs.readFileSync(path.join(goldDir, gold.config), 'utf8');
  cfgText = rename(cfgText);
  const cfg = JSON.parse(cfgText) as { title?: string; old: { name: string }; new: { name: string } };
  if (cfg.title) cfg.title = `${cfg.title.split(':')[0]}: ${titleCase(from)} to ${titleCase(to)}`;
  cfg.old.name = from;
  cfg.new.name = to;
  files.set(config, `${JSON.stringify(cfg, null, 2)}\n`);

  const proof = {
    schema: 0,
    id,
    title: `${gold.title.split(': ')[0]}: ${titleCase(from)} to ${titleCase(to)}`,
    pack: id,
    config,
    newImage: `${prefix}-new`,
    portDir: 'port',
    outDir: 'results',
    failOn: 'any',
    stack: [{ id: 'node', version: '22', probe: 'node -p process.versions.node' }],
  };
  files.set('proof.json', `${JSON.stringify(proof, null, 2)}\n`);

  const tplDir = path.join(templatesDir(), 'proof');
  const vars = {
    id,
    title: proof.title,
    fromTitle: titleCase(from),
    toTitle: titleCase(to),
    fromWithArticle: withArticle(titleCase(from)),
    prefix,
    portOld: String(ports[0]),
    portNew: String(ports[1]),
    gold: `examples/${goldName}`,
    portExpects:
      lang === 'ts'
        ? 'a `package.json`, a `tsconfig.json` and the TypeScript sources (`src/`); `rig/Dockerfile.new` runs `tsc` in the image and starts `dist/index.js`'
        : 'a `package.json` and an `index.js`',
    buildNote:
      lang === 'ts'
        ? 'Keep only source in this folder: `tsc` runs inside `rig/Dockerfile.new`, so there is no `dist/` or `node_modules` here. If your entry point is not `dist/index.js` (Nest writes `dist/main.js`), change the `CMD` of that Dockerfile.'
        : 'A target that needs a build step (TypeScript, Java, Go) builds it inside `rig/Dockerfile.new`; this folder keeps source only. `rwa new proof <pack-id> --lang ts` writes that Dockerfile for TypeScript.',
  };
  files.set('README.md', render(fs.readFileSync(path.join(tplDir, 'README.md.tpl'), 'utf8'), vars));
  if (lang === 'ts')
    files.set('rig/Dockerfile.new', fs.readFileSync(path.join(tplDir, 'Dockerfile.new.ts.tpl'), 'utf8'));
  files.set('port/README.md', render(fs.readFileSync(path.join(tplDir, 'port-README.md.tpl'), 'utf8'), vars));

  for (const [rel, data] of files) {
    const f = path.join(dest, rel);
    fs.mkdirSync(path.dirname(f), { recursive: true });
    fs.writeFileSync(f, data, { flag: 'wx' });
    const src = path.join(goldDir, rel);
    if (fs.existsSync(src) && fs.statSync(src).mode & 0o100) fs.chmodSync(f, 0o755);
  }
  return {
    dir: dest,
    files: [...files.keys()].sort(),
    prefix,
    ports,
    renamed: { stems, ports: Object.fromEntries([...portMap].map(([a, b]) => [String(a), b])) },
    notes: [
      `edit pins.env and rig/Dockerfile.old: they build the ORIGINAL from the gold folder's pinned commit (${goldName}); change them when your original is another app`,
      `add the target framework to "stack" in proof.json (id, version, a probe command that runs inside the port image)`,
    ],
  };
}

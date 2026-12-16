import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { findPacksRoot, parseManifest } from './manifest.js';
import { parsePackId, templatesDir, titleCase, withArticle } from './scaffold.js';

/** The folder a new API proof is copied from: complete, small, and proven in hosted CI. */
export const GOLD_PROOF = 'api-express-to-fastify';
const SKIP = new Set(['port', 'results', 'work', 'node_modules', 'README.md']);
const PORT_RANGE = [18200, 18990] as const;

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
  const goldPorts = [goldCfg.old.baseUrl, goldCfg.new.baseUrl].map((u) => Number(new URL(u).port));

  const used = usedByExamples(path.join(root, 'examples'));
  const short = proofPrefix(from, to, used.prefixes);
  const prefix = `rwa-${short}`;
  const ports = pickPorts(used.ports, o.isFree ?? portFreeNow);
  const config = `${from}-vs-${to}.api.json`;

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
    text = text
      .replaceAll(goldPrefix, prefix)
      .replaceAll(String(goldPorts[0]), String(ports[0]))
      .replaceAll(String(goldPorts[1]), String(ports[1]))
      .replaceAll(gold.config, config);
    files.set(rel, text);
  }

  let cfgText = fs.readFileSync(path.join(goldDir, gold.config), 'utf8');
  cfgText = cfgText
    .replaceAll(goldPrefix, prefix)
    .replaceAll(String(goldPorts[0]), String(ports[0]))
    .replaceAll(String(goldPorts[1]), String(ports[1]));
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
    notes: [
      `edit pins.env and rig/Dockerfile.old: they build the ORIGINAL from the gold folder's pinned commit (${goldName}); change them when your original is another app`,
      `add the target framework to "stack" in proof.json (id, version, a probe command that runs inside the port image)`,
    ],
  };
}

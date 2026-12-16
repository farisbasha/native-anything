import fs from 'node:fs';
import path from 'node:path';

export const BLOCK_START = '<!-- rewrite-anything:start -->';
export const BLOCK_END = '<!-- rewrite-anything:end -->';
/** Files that carry this marker are owned by rewrite-anything and may be refreshed. */
export const MANAGED = 'rewrite-anything:managed';

export type Kind = 'created' | 'updated' | 'unchanged' | 'skipped';
export interface Action {
  file: string;
  kind: Kind;
  note?: string;
}

/** Package root (a checkout or the npm package folder): dist/src/agents -> three levels up. */
export const packageRoot = (): string => path.resolve(import.meta.dirname, '../../..');
export const templatesDir = (root = packageRoot()): string => path.join(root, 'templates', 'agents');

export const readTemplate = (name: string, root = packageRoot()): string => {
  const f = path.join(templatesDir(root), name);
  if (!fs.existsSync(f)) throw new Error(`template not found: ${f} (reinstall rewrite-anything)`);
  return fs.readFileSync(f, 'utf8');
};

export interface Writer {
  dir: string;
  dryRun: boolean;
  force: boolean;
  actions: Action[];
}

const rel = (w: Writer, f: string): string => path.relative(w.dir, f) || f;

function put(w: Writer, file: string, content: string | Buffer, kind: Kind, note?: string): void {
  if (!w.dryRun && (kind === 'created' || kind === 'updated')) {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, content);
  }
  w.actions.push({ file: rel(w, file), kind, note });
}

/** A section between markers inside a file the user owns (AGENTS.md, CLAUDE.md, copilot-instructions.md). */
export function upsertBlock(w: Writer, file: string, body: string) {
  const block = `${BLOCK_START}\n${body.trim()}\n${BLOCK_END}\n`;
  if (!fs.existsSync(file)) return put(w, file, block, 'created');
  const cur = fs.readFileSync(file, 'utf8');
  const a = cur.indexOf(BLOCK_START);
  const b = cur.indexOf(BLOCK_END);
  if (a >= 0 && b > a) {
    const next = cur.slice(0, a) + block.trimEnd() + cur.slice(b + BLOCK_END.length);
    return put(
      w,
      file,
      next,
      next === cur ? 'unchanged' : 'updated',
      'refreshed the rewrite-anything section',
    );
  }
  const sep = cur.endsWith('\n\n') ? '' : cur.endsWith('\n') ? '\n' : '\n\n';
  put(w, file, `${cur}${sep}${block}`, 'updated', 'appended a rewrite-anything section');
}

/** A whole file we own. An existing file without our marker is left alone unless --force. */
export function writeManaged(w: Writer, file: string, content: string) {
  if (!fs.existsSync(file)) return put(w, file, content, 'created');
  const cur = fs.readFileSync(file, 'utf8');
  if (cur === content) return put(w, file, content, 'unchanged');
  if (cur.includes(MANAGED) || w.force) return put(w, file, content, 'updated');
  put(w, file, content, 'skipped', 'exists and is not managed by rewrite-anything (use --force to replace)');
}

/** Adds one server to an MCP JSON file (`mcpServers` or `servers`), keeping everything else. */
export function mergeMcp(
  w: Writer,
  file: string,
  key: 'mcpServers' | 'servers',
  entry: Record<string, unknown>,
) {
  let obj: Record<string, any> = {};
  if (fs.existsSync(file)) {
    try {
      obj = JSON.parse(fs.readFileSync(file, 'utf8'));
    } catch {
      return put(
        w,
        file,
        '',
        'skipped',
        'not valid JSON (comments?): add the server by hand, see docs/agents.md',
      );
    }
  }
  const cur = obj[key]?.['rewrite-anything'];
  if (cur && JSON.stringify(cur) === JSON.stringify(entry)) return put(w, file, '', 'unchanged');
  if (cur && !w.force)
    return put(
      w,
      file,
      '',
      'skipped',
      'already has a different "rewrite-anything" server (use --force to replace)',
    );
  obj[key] = { ...(obj[key] ?? {}), 'rewrite-anything': entry };
  put(w, file, `${JSON.stringify(obj, null, 2)}\n`, fs.existsSync(file) ? 'updated' : 'created');
}

/** Every file under `dir`, relative posix paths, sorted. */
export function walk(dir: string, skip: (rel: string) => boolean = () => false): string[] {
  const out: string[] = [];
  const rec = (d: string) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true }).sort((x, y) => x.name.localeCompare(y.name))) {
      const p = path.join(d, e.name);
      const r = path.relative(dir, p).split(path.sep).join('/');
      if (skip(r)) continue;
      if (e.isDirectory()) rec(p);
      else out.push(r);
    }
  };
  if (fs.existsSync(dir)) rec(dir);
  return out;
}

/** Pack files that travel with a skill: not the poster, and not whole example apps (examples/<app>/...). */
export const packFileSkip = (rel: string): boolean => rel === 'poster.json' || /^examples\/[^/]+\//.test(rel);

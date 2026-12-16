import fs from 'node:fs';
import path from 'node:path';

import { validateDiscovery } from '../discover/validate.js';
import { type Issue, issue, schemaIssues } from './issues.js';
import { FILES, HARNESS_DIR, readJson, rootForFile } from './layout.js';
import { checkMapping, type Mapping } from './mapping.js';
import { checkPlan, findDiscovery, loadPlan, type Plan } from './plan.js';

/** Context every artifact validator gets: the project root and the file's path. */
export interface ArtifactContext {
  root: string;
  file: string;
  /** True when a rule id resolves; set by the command layer once the rules engine is loaded. */
  ruleExists?: (id: string) => boolean;
}

export interface ArtifactKind {
  /** Schema file under src/core/schema. */
  file: string;
  /** Cross-field checks after the schema passed. */
  validate?: (doc: unknown, ctx: ArtifactContext) => Issue[];
}

const schemaDir = path.join(import.meta.dirname, '..', 'schema');

/**
 * Every file an agent (or rwa) writes in a migration, by its `schema` id. A new artifact kind is one entry here plus
 * its schema JSON. Validators return Issue[] (src/core/harness/issues.ts).
 */
export const ARTIFACTS: Record<string, ArtifactKind> = {
  'rewrite-anything/discovery@0': {
    file: 'discovery.v0.json',
    validate: (doc, ctx) => validateDiscovery(doc, ctx.root),
  },
  'rewrite-anything/plan@0': {
    file: 'plan.v0.json',
    validate: (doc, ctx) => {
      const d = findDiscovery(ctx.file, ctx.root);
      return checkPlan(doc as Plan, ctx.root, d ? readJson(d) : undefined);
    },
  },
  'rewrite-anything/mapping@0': {
    file: 'mapping.v0.json',
    validate: (doc, ctx) => {
      const sibling = path.join(path.dirname(ctx.file), FILES.plan);
      const plan = fs.existsSync(sibling) ? (readJson(sibling) as Plan) : loadPlan(ctx.root);
      return checkMapping(doc as Mapping, ctx.root, { plan, ruleExists: ctx.ruleExists });
    },
  },
  'rewrite-anything/state@0': { file: 'state.v0.json' },
  'rewrite-anything/next@0': { file: 'next.v0.json' },
  'rewrite-anything/handover@0': { file: 'handover.v0.json' },
};

export const JOURNAL_SCHEMA = 'rewrite-anything/journal@0';

const schemaCache = new Map<string, object>();
export function loadSchema(file: string): object {
  let s = schemaCache.get(file);
  if (!s) {
    s = JSON.parse(fs.readFileSync(path.join(schemaDir, file), 'utf8')) as object;
    schemaCache.set(file, s);
  }
  return s;
}

/** Schema plus cross-field checks for one parsed document. */
export function validateArtifact(doc: unknown, ctx: ArtifactContext): { schema?: string; issues: Issue[] } {
  const id = (doc as { schema?: unknown })?.schema;
  if (typeof id !== 'string')
    return {
      issues: [
        issue(
          'no-schema',
          '/schema',
          'the file has no "schema" field',
          `Add "schema": one of ${Object.keys(ARTIFACTS).join(', ')}.`,
        ),
      ],
    };
  const kind = ARTIFACTS[id];
  if (!kind)
    return {
      schema: id,
      issues: [
        issue(
          'unknown-schema',
          '/schema',
          `"${id}" is not a schema rwa validate knows`,
          `Use one of: ${Object.keys(ARTIFACTS).join(', ')}.`,
        ),
      ],
    };
  const issues = schemaIssues(doc, loadSchema(kind.file));
  if (issues.length) return { schema: id, issues };
  return { schema: id, issues: kind.validate?.(doc, ctx) ?? [] };
}

/** Every line of a journal.jsonl against journal@0 (the chain itself is checked by `rwa status --verify`). */
export function validateJournalText(text: string): Issue[] {
  const out: Issue[] = [];
  const schema = loadSchema('journal.v0.json');
  for (const [i, line] of text.split('\n').entries()) {
    if (!line.trim()) continue;
    let ev: unknown;
    try {
      ev = JSON.parse(line);
    } catch {
      out.push(
        issue('bad-json', `/${i}`, `line ${i + 1} is not JSON`, 'Journal lines are written by rwa only.'),
      );
      continue;
    }
    for (const x of schemaIssues(ev, schema)) out.push({ ...x, pointer: `/${i}${x.pointer}` });
  }
  return out;
}

export interface FileValidation {
  file: string;
  root: string;
  schema?: string;
  ok: boolean;
  issues: Issue[];
}

/** `rwa validate <file>`: reads, parses and validates one artifact. Root: --dir, else derived from the file. */
export function validateArtifactFile(
  file: string,
  opts: { root?: string; ruleExists?: (id: string) => boolean } = {},
): FileValidation {
  const abs = path.resolve(file);
  const root = path.resolve(opts.root ?? rootForFile(abs));
  const done = (schema: string | undefined, issues: Issue[]): FileValidation => ({
    file,
    root,
    schema,
    ok: !issues.some((i) => i.severity === 'error'),
    issues,
  });
  if (!fs.existsSync(abs))
    return done(undefined, [issue('file-not-found', '', `${file} does not exist`, 'Check the path.')]);
  const text = fs.readFileSync(abs, 'utf8');
  if (abs.endsWith('.jsonl')) return done(JOURNAL_SCHEMA, validateJournalText(text));
  let doc: unknown;
  try {
    doc = JSON.parse(text);
  } catch (e) {
    return done(undefined, [
      issue('bad-json', '', `not valid JSON: ${(e as Error).message}`, 'Fix the JSON syntax first.'),
    ]);
  }
  const r = validateArtifact(doc, { root, file: abs, ruleExists: opts.ruleExists });
  return done(r.schema, r.issues);
}

export function renderValidation(v: FileValidation): string {
  const head = v.ok
    ? `ok  ${v.file}${v.schema ? ` (${v.schema})` : ''}`
    : `FAIL  ${v.file}${v.schema ? ` (${v.schema})` : ''}`;
  const lines = v.issues.map(
    (i) =>
      `  ${i.severity === 'error' ? 'error' : 'warn '} ${i.code}  ${i.pointer || '/'}  ${i.message}\n        fix: ${i.fix}`,
  );
  const n = v.issues.filter((i) => i.severity === 'error').length;
  const tail = v.ok ? '' : `\n${n} error(s). Fix them in order and run rwa validate again.`;
  return `${[head, ...lines].join('\n')}${tail}\n`;
}

export { HARNESS_DIR };

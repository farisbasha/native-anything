#!/usr/bin/env node
// {{title}}: a rewrite-anything stack detector (command adapter, protocol rwa.adapter/0).
// Reads JSON requests, one per line, on stdin; writes one JSON response per line on stdout; logs go to stderr.
// A detector only READS files under params.root: it never writes, never runs project code, never uses the network.
// Guide: docs/detect.md in https://github.com/farisbasha/rewrite-anything. MIT, see LICENSE.
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';

const PROTOCOL = 'rwa.adapter/0';
const NAME = '{{id}}';
const VERSION = '0.1.0';
const SKIP = new Set(['node_modules', 'vendor', '.git', 'build', 'dist', 'target']);

const ok = (id, result) => ({ protocol: PROTOCOL, id, ok: true, result });
const fail = (id, code, message) => ({ protocol: PROTOCOL, id, ok: false, error: { code, message } });

/**
 * TODO(adapter): recognise your stack in ONE folder (`rel` is posix, relative to the root; '.' is the root) and return
 * a stack, or undefined. This sample recognises Deno projects by their deno.json / deno.jsonc.
 */
function detectFolder(root, rel) {
  const abs = path.join(root, rel);
  const manifest = ['deno.json', 'deno.jsonc'].find((f) => fs.existsSync(path.join(abs, f)));
  if (!manifest) return undefined;
  const text = fs.readFileSync(path.join(abs, manifest), 'utf8');
  const tasks = /"tasks"\s*:\s*\{([^}]*)\}/.exec(text)?.[1] ?? '';
  const has = (t) => new RegExp(`"${t}"\\s*:`).test(tasks);
  return {
    dir: rel,
    language: 'TypeScript',
    framework: '{{title}}',
    frameworkId: '{{id}}',
    kind: 'backend',
    commands: {
      ...(has('start') ? { run: 'deno task start' } : {}),
      ...(has('build') ? { build: 'deno task build' } : {}),
      test: 'deno test',
    },
    confidence: 0.9,
    evidence: [{ file: manifest, reason: 'Deno configuration file' }],
  };
}

/** Looks at the root and its sub-folders (three levels), skipping dependency and build folders. */
function detect(root) {
  const stacks = [];
  const walk = (rel, depth) => {
    const s = detectFolder(root, rel);
    if (s) stacks.push(s);
    if (depth >= 3) return;
    const entries = fs.readdirSync(path.join(root, rel), { withFileTypes: true });
    for (const e of entries.sort((a, b) => a.name.localeCompare(b.name)))
      if (e.isDirectory() && !e.name.startsWith('.') && !SKIP.has(e.name))
        walk(rel === '.' ? e.name : `${rel}/${e.name}`, depth + 1);
  };
  walk('.', 0);
  return stacks;
}

function handle(req) {
  switch (req.op) {
    case 'handshake':
      if (!req.params?.protocols?.includes(PROTOCOL))
        return fail(req.id, 'unsupported-protocol', `this adapter speaks ${PROTOCOL}`);
      return ok(req.id, { protocol: PROTOCOL, kind: 'detector', name: NAME, version: VERSION, capabilities: ['detect'] });
    case 'detect': {
      const root = req.params?.root;
      if (typeof root !== 'string' || !root) return fail(req.id, 'invalid-input', 'params.root is required');
      if (!fs.existsSync(root) || !fs.statSync(root).isDirectory()) return fail(req.id, 'not-found', `no such folder: ${root}`);
      try {
        return ok(req.id, { stacks: detect(root) });
      } catch (e) {
        return fail(req.id, 'failed', e.message);
      }
    }
    default:
      return fail(req.id, 'unsupported-op', `unknown operation "${req.op}"`);
  }
}

readline.createInterface({ input: process.stdin }).on('line', (line) => {
  if (!line.trim()) return;
  let req;
  try {
    req = JSON.parse(line);
  } catch {
    return void process.stdout.write(`${JSON.stringify(fail(0, 'invalid-request', 'not JSON'))}\n`);
  }
  if (!Number.isInteger(req.id) || typeof req.op !== 'string')
    return void process.stdout.write(`${JSON.stringify(fail(0, 'invalid-request', 'needs id and op'))}\n`);
  process.stdout.write(`${JSON.stringify(handle(req))}\n`);
});

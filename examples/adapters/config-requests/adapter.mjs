#!/usr/bin/env node
// Config Requests: a rewrite-anything corpus importer (command adapter, protocol rwa.adapter/0).
// `source` is another API proof config (*.api.json). The importer returns the hand-written requests of its
// `{"kind": "requests"}` corpus sources, in order and unchanged, so two proofs of the same original replay the same
// requests without a copy. Bruno, OpenAPI and other sources of that config are not followed: list them in your own config.
// One option: `options.pathPrefix` (for example "/api") is put before every path, so one shared corpus serves an
// application that mounts its API under a prefix and one that does not.
// Reads JSON requests, one per line, on stdin; writes one JSON response per line on stdout; logs go to stderr.
// Guide: docs/contributing/adapters.md in https://github.com/farisbasha/rewrite-anything. MIT, see LICENSE.
import fs from 'node:fs';
import readline from 'node:readline';

const PROTOCOL = 'rwa.adapter/0';
const NAME = 'config-requests';
const VERSION = '0.1.0';

const ok = (id, result) => ({ protocol: PROTOCOL, id, ok: true, result });
const fail = (id, code, message) => ({ protocol: PROTOCOL, id, ok: false, error: { code, message } });

// What the wire request can carry. `form` (multipart) and per-side overrides (`sides`) cannot be sent through the
// protocol: a request that uses them is an error, never silently changed.
const COPIED = ['id', 'method', 'path', 'headers', 'contentType', 'captures', 'expectStatus'];
const REFUSED = ['form', 'sides'];

/** The same body the engine builds for an inline request: `body` as written, else `JSON.stringify(json)`. */
function toWire(r, where, prefix) {
  for (const k of REFUSED) if (r[k] !== undefined) throw new Error(`${where}: "${k}" cannot be imported`);
  const out = { area: 'config' };
  for (const k of COPIED) if (r[k] !== undefined) out[k] = r[k];
  if (prefix && typeof out.path === 'string') out.path = `${prefix}${out.path}`;
  const body = r.body ?? (r.json !== undefined ? JSON.stringify(r.json) : undefined);
  if (body !== undefined) out.body = body;
  return out;
}

function importSource(source, prefix) {
  const cfg = JSON.parse(fs.readFileSync(source, 'utf8'));
  if (!Array.isArray(cfg.corpus)) throw new Error(`${source} has no corpus list`);
  const requests = [];
  for (const [i, s] of cfg.corpus.entries()) {
    if (s?.kind !== 'requests') continue;
    for (const [j, r] of (s.requests ?? []).entries()) requests.push(toWire(r, `corpus[${i}].requests[${j}]`, prefix));
  }
  if (requests.length === 0) throw new Error(`${source} has no "requests" corpus source`);
  return requests;
}

function handle(req) {
  switch (req.op) {
    case 'handshake':
      if (!req.params?.protocols?.includes(PROTOCOL))
        return fail(req.id, 'unsupported-protocol', `this adapter speaks ${PROTOCOL}`);
      return ok(req.id, { protocol: PROTOCOL, kind: 'importer', name: NAME, version: VERSION, capabilities: ['import'] });
    case 'import': {
      const source = req.params?.source;
      if (typeof source !== 'string' || !source) return fail(req.id, 'invalid-input', 'params.source is required');
      if (!fs.existsSync(source)) return fail(req.id, 'not-found', `no such file: ${source}`);
      const prefix = req.params?.options?.pathPrefix ?? '';
      if (typeof prefix !== 'string' || (prefix && !/^\/[^?#]*[^/?#]$/.test(prefix)))
        return fail(req.id, 'invalid-input', 'options.pathPrefix must be a path such as "/api" (leading slash, no trailing slash)');
      try {
        return ok(req.id, { requests: importSource(source, prefix), vars: {}, warnings: [] });
      } catch (e) {
        return fail(req.id, 'invalid-input', e.message);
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

#!/usr/bin/env node
// Request Lines: a rewrite-anything corpus importer (command adapter, protocol rwa.adapter/0).
// Reads JSON requests, one per line, on stdin; writes one JSON response per line on stdout; logs go to stderr.
// Guide: docs/contributing/adapters.md in https://github.com/farisbasha/rewrite-anything. MIT, see LICENSE.
import fs from 'node:fs';
import readline from 'node:readline';

const PROTOCOL = 'rwa.adapter/0';
const NAME = 'request-lines';
const VERSION = '0.1.0';

const ok = (id, result) => ({ protocol: PROTOCOL, id, ok: true, result });
const fail = (id, code, message) => ({ protocol: PROTOCOL, id, ok: false, error: { code, message } });

/** TODO(adapter): turn the file at `source` into corpus requests. This sample reads lines like `GET /users/1`. */
function importSource(source) {
  const requests = [];
  for (const raw of fs.readFileSync(source, 'utf8').split('\n')) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const [method, path, ...name] = line.split(/\s+/);
    if (!/^[A-Za-z]+$/.test(method) || !path?.startsWith('/')) throw new Error(`cannot read "${line}"`);
    requests.push({ area: path.split('/')[1] || 'root', name: name.join(' ') || `${method} ${path}`, method, path });
  }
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
      try {
        return ok(req.id, { requests: importSource(source), vars: {}, warnings: [] });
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

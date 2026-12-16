#!/usr/bin/env node
// Sqlite Node: a rewrite-anything database adapter (command adapter, protocol rwa.adapter/0). Needs Node 22.5+ for node:sqlite.
// Reads JSON requests, one per line, on stdin; writes one JSON response per line on stdout; logs go to stderr.
// Guide: docs/contributing/adapters.md in https://github.com/farisbasha/rewrite-anything. MIT, see LICENSE.
import readline from 'node:readline';
import { DatabaseSync } from 'node:sqlite';

const PROTOCOL = 'rwa.adapter/0';
const NAME = 'sqlite-node';
const VERSION = '0.1.0';

const ok = (id, result) => ({ protocol: PROTOCOL, id, ok: true, result });
const fail = (id, code, message) => ({ protocol: PROTOCOL, id, ok: false, error: { code, message } });

let db;
/** TODO(adapter): connect to your database here. `options` is `connection.options` of the rwa config. */
function connect(options) {
  db ??= new DatabaseSync(options.path ?? ':memory:', { readOnly: !!options.path });
  return db;
}

/** Defence in depth: rwa already filters, an adapter must refuse writes on its own too. */
function readOnly(sql) {
  const s = sql.trim().replace(/;+\s*$/, '');
  if (!/^(select|with)\b/i.test(s)) return null;
  if (s.includes(';')) return null;
  return s;
}

/** Row values must be JSON: big integers and blobs as strings, NULL as null. */
const plain = (row) =>
  Object.fromEntries(
    Object.entries(row).map(([k, v]) => [k, typeof v === 'bigint' ? v.toString() : v instanceof Uint8Array ? Buffer.from(v).toString('base64') : v]),
  );

function handle(req) {
  switch (req.op) {
    case 'handshake':
      if (!req.params?.protocols?.includes(PROTOCOL))
        return fail(req.id, 'unsupported-protocol', `this adapter speaks ${PROTOCOL}`);
      return ok(req.id, { protocol: PROTOCOL, kind: 'db-adapter', name: NAME, version: VERSION, capabilities: ['query'] });
    case 'query': {
      const sql = req.params?.sql;
      if (typeof sql !== 'string' || !sql) return fail(req.id, 'invalid-input', 'params.sql is required');
      const safe = readOnly(sql);
      if (!safe) return fail(req.id, 'read-only', 'only a single SELECT or WITH statement is allowed');
      try {
        return ok(req.id, { rows: connect(req.params.options ?? {}).prepare(safe).all().map(plain) });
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

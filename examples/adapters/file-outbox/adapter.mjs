#!/usr/bin/env node
// File Outbox: a rewrite-anything sink (command adapter, protocol rwa.adapter/0). It catches side effects of the
// application under test. This sample reads lines the application appends to a file (an audit log, an outbox).
// Reads JSON requests, one per line, on stdin; writes one JSON response per line on stdout; logs go to stderr.
// Guide: docs/contributing/adapters.md in https://github.com/farisbasha/rewrite-anything. MIT, see LICENSE.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import readline from 'node:readline';

const PROTOCOL = 'rwa.adapter/0';
const NAME = 'file-outbox';
const VERSION = '0.1.0';
const KIND = 'file-outbox';

const ok = (id, result) => ({ protocol: PROTOCOL, id, ok: true, result });
const fail = (id, code, message) => ({ protocol: PROTOCOL, id, ok: false, error: { code, message } });

let file;
let offset = 0;

/** TODO(adapter): start whatever catches the side effect (a server, a watcher...) and return the variables the application needs. */
function start(options) {
  file = options.file ?? path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'rwa-sink-')), 'events.log');
  fs.writeFileSync(file, '');
  offset = 0;
  return { RWA_FILE_OUTBOX_FILE: file };
}

/** TODO(adapter): return and forget everything captured since the last call. */
function drain() {
  const text = fs.readFileSync(file, 'utf8').slice(offset);
  offset += text.length;
  return text.split('\n').filter(Boolean).map((label) => ({ kind: KIND, label }));
}

function handle(req) {
  switch (req.op) {
    case 'handshake':
      if (!req.params?.protocols?.includes(PROTOCOL))
        return fail(req.id, 'unsupported-protocol', `this adapter speaks ${PROTOCOL}`);
      return ok(req.id, { protocol: PROTOCOL, kind: 'sink', name: NAME, version: VERSION, capabilities: ['start', 'drain', 'stop', 'selftest'] });
    case 'start':
      return ok(req.id, { env: start(req.params?.options ?? {}) });
    case 'drain':
      return file ? ok(req.id, { events: drain() }) : fail(req.id, 'invalid-request', 'start first');
    case 'selftest':
      if (!file) return fail(req.id, 'invalid-request', 'start first');
      fs.appendFileSync(file, 'selftest event\n');
      return ok(req.id, {});
    case 'stop':
      return ok(req.id, {});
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

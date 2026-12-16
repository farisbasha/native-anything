#!/usr/bin/env node
// Order Numbers: a rewrite-anything response normaliser (command adapter, protocol rwa.adapter/0). It replaces values that
// differ between two runs of the SAME application (an order number, a build stamp...) by a stable placeholder, so the
// original and the port compare equal where they should. This sample masks order numbers such as ORD-123456.
// Reads JSON requests, one per line, on stdin; writes one JSON response per line on stdout; logs go to stderr.
// Guide: docs/contributing/adapters.md in https://github.com/farisbasha/rewrite-anything. MIT, see LICENSE.
import readline from 'node:readline';

const PROTOCOL = 'rwa.adapter/0';
const NAME = 'order-numbers';
const VERSION = '0.1.0';

const ok = (id, result) => ({ protocol: PROTOCOL, id, ok: true, result });
const fail = (id, code, message) => ({ protocol: PROTOCOL, id, ok: false, error: { code, message } });

/** TODO(adapter): the rule. Replace only what is volatile, and keep everything else byte for byte: a value this masks can no longer differ. */
const VOLATILE = /\bORD-\d{6}\b/g;
const PLACEHOLDER = '<order-numbers>';

/** Must be deterministic and idempotent: normalising an already normalised value changes nothing. */
function normalise(value) {
  if (typeof value === 'string') return value.replace(VOLATILE, PLACEHOLDER);
  if (Array.isArray(value)) return value.map(normalise);
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, normalise(v)]));
  return value;
}

function handle(req) {
  switch (req.op) {
    case 'handshake':
      if (!req.params?.protocols?.includes(PROTOCOL))
        return fail(req.id, 'unsupported-protocol', `this adapter speaks ${PROTOCOL}`);
      return ok(req.id, { protocol: PROTOCOL, kind: 'normaliser', name: NAME, version: VERSION, capabilities: ['normalise'] });
    case 'normalise': {
      const items = req.params?.items;
      if (!Array.isArray(items)) return fail(req.id, 'invalid-input', 'params.items must be a list');
      // one answer per item, in the same order; kind "text" stays a string, kind "json" stays JSON
      return ok(req.id, { items: items.map((item) => ({ value: normalise(item.value) })) });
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

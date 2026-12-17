#!/usr/bin/env node
// The one declared difference of the Symfony Demo proof (PREREG.md, "What counts"): the "Show code" modal shows the source of the
// controller and template that rendered the page. The original shows its PHP controller and Twig template; the port shows its
// Laravel controller and Blade view. This normaliser (command adapter, protocol rwa.adapter/0) replaces, on BOTH sides alike, only
// the text inside the modal's `<p class="file-link">` and `<code class="php">` / `<code class="twig">` elements, and only between
// `id="sourceCodeModal"` and the end of the page's sidebar. Everything else stays byte for byte, the modal's markup included.
import readline from 'node:readline';

const PROTOCOL = 'rwa.adapter/0';
const NAME = 'symfony-demo-source-code';
const VERSION = '1.0.0';
const PLACEHOLDER = '<source-code>';

const ok = (id, result) => ({ protocol: PROTOCOL, id, ok: true, result });
const fail = (id, code, message) => ({ protocol: PROTOCOL, id, ok: false, error: { code, message } });

/** Deterministic and idempotent: a normalised body comes back unchanged. */
export function normaliseText(text) {
  const start = text.indexOf('id="sourceCodeModal"');
  if (start < 0) return text;
  const footer = text.indexOf('<footer>', start);
  const end = footer < 0 ? text.length : footer;
  const modal = text
    .slice(start, end)
    .replace(/(<p class="file-link">)[\s\S]*?(<\/p>)/g, `$1${PLACEHOLDER}$2`)
    .replace(/(<code class="(?:php|twig)">)[\s\S]*?(<\/code>)/g, `$1${PLACEHOLDER}$2`);
  return text.slice(0, start) + modal + text.slice(end);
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
      return ok(req.id, {
        items: items.map((item) => ({ value: item.kind === 'text' && typeof item.value === 'string' ? normaliseText(item.value) : item.value })),
      });
    }
    default:
      return fail(req.id, 'unsupported-op', `unknown operation "${req.op}"`);
  }
}

if (import.meta.url === `file://${process.argv[1]}`)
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

#!/usr/bin/env node
// Writes the `rwa prove api` config of this proof from wordpress-to-nextjs's (the same original, the same 1,272 requests, the same
// normalisers): only the title and the second side's name change, and the page-facts command is called at its path in that pack.
// Usage: node api-config.mjs   The output (addresses.api.json) is committed.
import fs from 'node:fs';
import path from 'node:path';

const here = import.meta.dirname;
const nx = path.join(here, '../../../wordpress-to-nextjs/examples/theme-unit-test');
const cfg = JSON.parse(fs.readFileSync(path.join(nx, 'addresses.api.json'), 'utf8'));
cfg.title = 'Theme Unit Test: WordPress 7.2 (Twenty Twenty-One) to Laravel, every address';
cfg.new.name = 'laravel';
cfg.normalise.commands = cfg.normalise.commands.map((c) =>
  c.id === 'page-facts' ? { ...c, command: 'node ../../../wordpress-to-nextjs/examples/theme-unit-test/page-facts.mjs' } : c,
);
const out = path.join(here, 'addresses.api.json');
fs.writeFileSync(out, `${JSON.stringify(cfg, null, 2)}\n`);
console.log(`${out}: ${cfg.corpus[0].requests.length} requests`);

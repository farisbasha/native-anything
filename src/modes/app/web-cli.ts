import path from 'node:path';
import { parseArgs } from 'node:util';

import { c, info } from '../../core/util/log.js';
import { PROFILES } from './drivers/web/capture.js';
import { captureFlow, loadFlow } from './drivers/web/flow.js';

export const WEB_HELP = `rwa web: capture and compare web apps (headless Chrome, phone viewport)

Usage
  rwa web capture <url|built-app-dir> --flow <flow.json> [--out <dir>] [--device galaxy-a22|iphone-16]
                                          one screenshot + element tree per state in the flow
Flow file: { "start": "/", "states": [ { "name": "home" }, { "name": "daily", "actions": [ { "tap": "Start" } ] } ] }
Actions: { "tap": "<text>" } | { "type": { "selector": "<css>", "text": "<s>" } } | { "goto": "/path" } | { "wait": <ms> }
Every state starts from a fresh page load, so states never depend on each other. The clock is frozen,
Math.random is seeded and animations are off unless --no-deterministic is given.`;

export async function webCommand(argv: string[]): Promise<number> {
  const { values, positionals } = parseArgs({
    args: argv,
    allowPositionals: true,
    options: {
      flow: { type: 'string' },
      out: { type: 'string' },
      device: { type: 'string' },
      'no-deterministic': { type: 'boolean' },
      help: { type: 'boolean', short: 'h' },
    },
  });
  const [sub, target] = positionals;
  if (values.help || !sub) {
    console.log(WEB_HELP);
    return sub || values.help ? 0 : 1;
  }
  if (sub === 'capture') {
    if (!target || !values.flow) {
      console.error('usage: rwa web capture <url|dir> --flow <flow.json> [--out <dir>]\n');
      return 1;
    }
    const device = values.device ?? 'galaxy-a22';
    if (!PROFILES[device]) {
      console.error(`unknown device "${device}". Known: ${Object.keys(PROFILES).join(', ')}`);
      return 1;
    }
    const out = path.resolve(values.out ?? 'web-capture');
    const trees = await captureFlow({
      target,
      flow: loadFlow(values.flow),
      outDir: out,
      device,
      determinism: values['no-deterministic'] ? false : undefined,
    });
    for (const [name, t] of Object.entries(trees))
      info(`${c.green('captured')} ${name}: ${t.items.length} items -> ${path.join(out, name)}.png`);
    return 0;
  }
  console.error(`unknown web command "${sub}"\n`);
  console.log(WEB_HELP);
  return 1;
}

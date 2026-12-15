#!/usr/bin/env node
import { parseArgs } from 'node:util';

import { HELP, VERSION } from './cli-help.js';
import { OPTIONS } from './cli-options.js';
import { COMMANDS } from './commands/index.js';
import { c, setQuiet } from './core/util/log.js';
import { mcpCommand } from './mcp/index.js';
import { webCommand } from './modes/app/web-cli.js';

async function main(argv: string[]): Promise<number> {
  if (argv[0] === 'web') return webCommand(argv.slice(1));
  if (argv[0] === 'mcp') return mcpCommand(VERSION);
  const { values, positionals } = parseArgs({ args: argv, allowPositionals: true, options: OPTIONS });
  if (values.version) {
    console.log(VERSION);
    return 0;
  }
  const [cmd, ...rest] = positionals;
  if (values.help || !cmd) {
    console.log(HELP);
    return cmd || values.help ? 0 : 1;
  }
  setQuiet(!!values.quiet);

  const handler = Object.hasOwn(COMMANDS, cmd) ? COMMANDS[cmd] : undefined;
  if (!handler) {
    console.error(`unknown command "${cmd}"\n`);
    console.log(HELP);
    return 1;
  }
  return handler(values, rest);
}

main(process.argv.slice(2)).then(
  (code) => process.exit(code),
  (e: unknown) => {
    console.error(c.red(`error: ${e instanceof Error ? e.message : String(e)}`));
    process.exit(1);
  },
);

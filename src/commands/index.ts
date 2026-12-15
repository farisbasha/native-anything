import type { Values } from '../cli-options.js';
import { LEGACY_COMMANDS } from './legacy.js';

export type Handler = (values: Values, rest: string[]) => Promise<number> | number;

/**
 * The command table: `rwa <name> ...` runs the handler. A new command is a new file exporting a Handler plus one line
 * here. Commands that parse their own arguments (web, mcp) are routed first in cli.ts.
 */
export const COMMANDS: Record<string, Handler> = {
  ...LEGACY_COMMANDS,
};

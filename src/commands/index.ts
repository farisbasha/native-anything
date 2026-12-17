import type { Values } from '../cli-options.js';
import { cmdA11y } from './a11y.js';
import { cmdApprove } from './approve.js';
import { cmdBlock } from './block.js';
import { cmdClaim, cmdRelease } from './claim.js';
import { cmdConformance } from './conformance.js';
import { cmdDetect } from './detect.js';
import { cmdEval } from './eval.js';
import { cmdFlows } from './flows.js';
import { cmdJudge } from './judge.js';
import { cmdLedger } from './ledger.js';
import { LEGACY_COMMANDS } from './legacy.js';
import { cmdMatrix } from './matrix.js';
import { cmdNext } from './next.js';
import { cmdPr } from './pr.js';
import { cmdProve } from './prove.js';
import { cmdRules } from './rules.js';
import { cmdSignoff } from './signoff.js';
import { cmdStart } from './start.js';
import { cmdStatus } from './status.js';
import { cmdTrust } from './trust.js';
import { cmdValidate } from './validate.js';
import { cmdWaiver } from './waiver.js';
import { cmdWanted } from './wanted.js';

export type Handler = (values: Values, rest: string[]) => Promise<number> | number;

/** Old command names that still run, never shown in help or suggestions: name -> current command. */
export const HIDDEN_ALIASES: Record<string, string> = { parity: 'prove' };

/**
 * The command table: `rwa <name> ...` runs the handler. A new command is a new file exporting a Handler plus one line
 * here. Commands that parse their own arguments (web, mcp) are routed first in cli.ts.
 */
export const COMMANDS: Record<string, Handler> = {
  ...LEGACY_COMMANDS,
  matrix: cmdMatrix,
  a11y: cmdA11y,
  conformance: cmdConformance,
  flows: cmdFlows,
  ledger: cmdLedger,
  detect: cmdDetect,
  pr: cmdPr,
  validate: cmdValidate,
  status: cmdStatus,
  start: cmdStart,
  next: cmdNext,
  claim: cmdClaim,
  release: cmdRelease,
  block: cmdBlock,
  approve: cmdApprove,
  prove: cmdProve,
  judge: cmdJudge,
  waiver: cmdWaiver,
  signoff: cmdSignoff,
  rules: cmdRules,
  eval: cmdEval,
  trust: cmdTrust,
  wanted: cmdWanted,
};

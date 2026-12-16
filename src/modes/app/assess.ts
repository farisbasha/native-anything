import { type AssessReport, assess as assessCore } from '../../core/assess/assess.js';
import { scanFlutter } from './profiles/flutter/inventory/scan.js';
import { scanProject } from './profiles/rn-expo/inventory/scan.js';

export type { AssessReport };

/** `rwa assess` with the app-mode scanners plugged in. Use this one from the CLI, MCP server and tests. */
export const assess = (root: string): AssessReport =>
  assessCore(root, { scanExpo: scanProject, scanFlutter });

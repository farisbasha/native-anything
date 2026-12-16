import fs from 'node:fs';
import path from 'node:path';
import { parseApiConfig } from '../api/config.js';
import type { ApiConfig } from '../api/types.js';

export const UPGRADE_CONFIG_FILE = 'rewrite-anything.upgrade.json';

export interface UpgradeInfo {
  /** The framework or runtime being upgraded, e.g. `express`. */
  framework: string;
  from: string;
  to: string;
  /** Only `api` is implemented. */
  mode: 'api';
}

/**
 * An upgrade config is an API config (OLD = the service before, NEW = the same service after) plus an `upgrade`
 * block naming what changed. Everything else (corpus, probes, DB mapping, sinks, waivers) works as in `rwa parity api`.
 */
export function loadUpgradeConfig(
  file?: string,
  cwd = process.cwd(),
): { cfg: ApiConfig; upgrade: UpgradeInfo } {
  const f = path.resolve(cwd, file ?? UPGRADE_CONFIG_FILE);
  if (!fs.existsSync(f)) throw new Error(`upgrade config not found: ${f}`);
  let json: Record<string, unknown>;
  try {
    json = JSON.parse(fs.readFileSync(f, 'utf8'));
  } catch (e) {
    throw new Error(`${f} is not valid JSON: ${e instanceof Error ? e.message : String(e)}`);
  }
  const u = json.upgrade as Partial<UpgradeInfo> | undefined;
  if (!u || typeof u !== 'object')
    throw new Error(`${f}: needs an "upgrade" block: {"framework", "from", "to"}`);
  for (const k of ['framework', 'from', 'to'] as const)
    if (typeof u[k] !== 'string' || !u[k]) throw new Error(`${f}: upgrade.${k} must be a non-empty string`);
  if (u.mode !== undefined && u.mode !== 'api')
    throw new Error(
      `${f}: upgrade.mode "${u.mode}" is not implemented. Only "api" is: app-mode upgrade parity is on the roadmap (docs/upgrade.md)`,
    );
  const { upgrade: _drop, ...rest } = json;
  const cfg = parseApiConfig(rest, path.dirname(f));
  return {
    cfg,
    upgrade: { framework: u.framework as string, from: u.from as string, to: u.to as string, mode: 'api' },
  };
}

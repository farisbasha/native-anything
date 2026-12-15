import { sh, sleep } from '../../../core/util/exec.js';
import type { ApiConfig, Side, SideConfig } from '../types.js';
import { send } from './http.js';

export interface LifecycleEnv {
  /** Sink addresses, set when sinks are enabled. */
  smtpHost?: string;
  smtpPort?: number;
  httpSinkUrl?: string;
  /** Every variable the sinks want the application to see (a superset of the three above). */
  vars?: Record<string, string>;
}

/** Environment passed to the start/stop/reset commands of a side. */
export function sideEnv(cfg: ApiConfig, side: Side, extra: LifecycleEnv = {}): NodeJS.ProcessEnv {
  const s = cfg[side];
  const env: NodeJS.ProcessEnv = {
    ...process.env,
    ...cfg.determinism.env,
    ...(s.env ?? {}),
    RWA_SIDE: side,
    RWA_NAME: s.name,
    RWA_BASE_URL: s.baseUrl,
    RWA_RUN_ID: cfg.determinism.runId,
  };
  if (cfg.determinism.clock) env.RWA_CLOCK = cfg.determinism.clock;
  if (extra.smtpHost) env.RWA_SMTP_HOST = extra.smtpHost;
  if (extra.smtpPort) env.RWA_SMTP_PORT = String(extra.smtpPort);
  if (extra.httpSinkUrl) env.RWA_HTTP_SINK_URL = extra.httpSinkUrl;
  Object.assign(env, extra.vars ?? {});
  return env;
}

export class LifecycleError extends Error {}

async function command(
  cfg: ApiConfig,
  side: Side,
  which: 'start' | 'stop' | 'reset',
  extra: LifecycleEnv,
): Promise<void> {
  const line = cfg[side][which];
  if (!line) return;
  const r = await sh(line, { cwd: cfg.root, env: sideEnv(cfg, side, extra), timeoutMs: 10 * 60_000 });
  if (r.code !== 0)
    throw new LifecycleError(
      `${side}.${which} failed (exit ${r.code}): ${(r.stderr || r.stdout).trim().slice(-800)}`,
    );
}

/** Polls until the side answers any HTTP request. */
export async function waitReady(s: SideConfig, label: string): Promise<void> {
  const timeout = s.ready?.timeoutMs ?? 60_000;
  const pth = s.ready?.path ?? '/';
  const t0 = Date.now();
  for (;;) {
    const r = await send(s.baseUrl, { method: 'GET', path: pth, headers: {} }, 3_000);
    if (r.status > 0) return;
    if (Date.now() - t0 > timeout)
      throw new LifecycleError(
        `${label} (${s.baseUrl}) did not answer within ${Math.round(timeout / 1000)} s: ${r.error ?? ''}`,
      );
    await sleep(250);
  }
}

export const start = (cfg: ApiConfig, side: Side, extra: LifecycleEnv = {}) =>
  command(cfg, side, 'start', extra);
export const stop = (cfg: ApiConfig, side: Side, extra: LifecycleEnv = {}) =>
  command(cfg, side, 'stop', extra);

/** Runs the reset command (fresh database) and waits until the side answers. */
export async function reset(cfg: ApiConfig, side: Side, extra: LifecycleEnv = {}): Promise<void> {
  await command(cfg, side, 'reset', extra);
  await waitReady(cfg[side], side);
}

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { run } from '../../../../core/util/exec.js';
import { warn } from '../../../../core/util/log.js';
import { type RetryOptions, withRetries } from '../../../../core/util/retry.js';

const env = () => ({
  ...process.env,
  MAESTRO_CLI_NO_ANALYTICS: '1',
  MAESTRO_CLI_ANALYSIS_NOTIFICATION_DISABLED: 'true',
  MAESTRO_DISABLE_UPDATE_CHECK: 'true',
});

/** Parses the stdout of `maestro hierarchy` (progress lines may come before the JSON). */
export function parseHierarchy(code: number, stdout: string, stderr: string): unknown {
  const start = stdout.indexOf('{');
  if (code !== 0 || start < 0) {
    // Maestro prints its real error (driver start-up, timeouts) on stderr; keep a generous tail.
    const detail = (stderr.trim() || stdout.trim()).slice(-1500);
    throw new Error(`maestro hierarchy failed (exit ${code}): ${detail}`);
  }
  return JSON.parse(stdout.slice(start));
}

/**
 * `maestro hierarchy` as JSON (about 30 s per call: use it only on candidate passes). Retried up to 3 times with
 * backoff: on a hosted runner the Maestro driver sometimes fails to start the first time. The error carries
 * Maestro's own stderr.
 */
export async function hierarchy(
  udid: string,
  exec: typeof run = run,
  retry: Partial<RetryOptions> = {},
): Promise<unknown> {
  return withRetries(
    async () => {
      const r = await exec('maestro', ['--device', udid, 'hierarchy'], { env: env(), timeoutMs: 240_000 });
      return parseHierarchy(r.code, r.stdout, r.stderr);
    },
    {
      attempts: 3,
      backoffMs: 10_000,
      onRetry: (n, e) => warn(`maestro hierarchy attempt ${n} failed, retrying: ${e.message.split('\n')[0]}`),
      ...retry,
    },
  );
}

/** Runs a Maestro flow given as YAML text. The flow file lives in a temp folder that is removed after. */
export async function runFlow(udid: string, yaml: string, timeoutMs = 300_000) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nativeany-flow-'));
  const file = path.join(dir, 'flow.yaml');
  fs.writeFileSync(file, yaml);
  try {
    return await run('maestro', ['--device', udid, 'test', file], { env: env(), timeoutMs, cwd: dir });
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

/**
 * Opens `<scheme>://<route>` once through Maestro and taps "Open" on the system prompt, so iOS
 * remembers the answer and later `simctl openurl` calls open silently.
 */
export function approvalFlow(bundleId: string, url: string): string {
  return `appId: ${bundleId}
---
- launchApp:
    stopApp: true
- openLink: ${JSON.stringify(url)}
- repeat:
    while:
      visible: "Open"
    times: 5
    commands:
      - tapOn:
          text: "Open"
          optional: true
- waitForAnimationToEnd
`;
}

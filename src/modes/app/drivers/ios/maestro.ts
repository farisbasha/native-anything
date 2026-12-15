import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { run } from '../../../../core/util/exec.js';

const env = () => ({
  ...process.env,
  MAESTRO_CLI_NO_ANALYTICS: '1',
  MAESTRO_CLI_ANALYSIS_NOTIFICATION_DISABLED: 'true',
  MAESTRO_DISABLE_UPDATE_CHECK: 'true',
});

/** `maestro hierarchy` as JSON (about 30 s per call: use it only on candidate passes). */
export async function hierarchy(udid: string): Promise<unknown> {
  const r = await run('maestro', ['--device', udid, 'hierarchy'], { env: env(), timeoutMs: 240_000 });
  const start = r.stdout.indexOf('{');
  if (r.code !== 0 || start < 0) {
    throw new Error(`maestro hierarchy failed (${r.code}): ${(r.stderr || r.stdout).trim().slice(-400)}`);
  }
  return JSON.parse(r.stdout.slice(start));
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

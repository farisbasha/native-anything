import fs from 'node:fs';
import os from 'node:os';
import { run, which } from '../../core/util/exec.js';
import { c } from '../../core/util/log.js';
import { listDevices } from './drivers/ios/simctl.js';

export interface Check {
  name: string;
  ok: boolean;
  required: boolean;
  detail: string;
  fix?: string;
}

async function version(cmd: string, args: string[]): Promise<string | null> {
  const r = await run(cmd, args, { timeoutMs: 60_000 });
  return r.code === 0 ? (r.stdout || r.stderr).trim().split('\n')[0] : null;
}

export async function doctor(device?: string): Promise<Check[]> {
  const checks: Check[] = [];
  const mac = process.platform === 'darwin';
  checks.push({
    name: 'macOS',
    ok: mac,
    required: true,
    detail: mac ? `${os.release()} (${os.arch()})` : `${process.platform}: the simulator needs macOS`,
  });
  const nodeMajor = Number(process.versions.node.split('.')[0]);
  checks.push({ name: 'Node.js >= 20', ok: nodeMajor >= 20, required: true, detail: process.versions.node });
  if (!mac) return checks;

  const devDir = await version('xcode-select', ['-p']);
  const xcode = await version('xcodebuild', ['-version']);
  checks.push({
    name: 'Xcode',
    ok: !!xcode,
    required: true,
    detail: xcode ? `${xcode} (${process.env.DEVELOPER_DIR ?? devDir})` : 'xcodebuild not usable',
    fix: 'Install Xcode, or point DEVELOPER_DIR at Xcode.app/Contents/Developer',
  });

  let devices: Awaited<ReturnType<typeof listDevices>> = [];
  try {
    devices = await listDevices();
  } catch {
    /* reported below */
  }
  const ios = devices.filter((d) => d.runtime.startsWith('iOS'));
  checks.push({
    name: 'iOS simulator runtime',
    ok: ios.length > 0,
    required: true,
    detail: ios.length ? [...new Set(ios.map((d) => d.runtime))].join(', ') : 'no iOS simulators',
    fix: 'xcodebuild -downloadPlatform iOS',
  });
  if (device) {
    const d = devices.find((x) => x.udid === device || x.name === device);
    checks.push({
      name: `device "${device}"`,
      ok: !!d,
      required: true,
      detail: d ? `${d.udid} ${d.state} ${d.runtime}` : 'not found',
      fix: `xcrun simctl create "${device}" "iPhone 16"`,
    });
  }

  const maestro = await which('maestro');
  checks.push({
    name: 'Maestro (element frames, first deep-link accept)',
    ok: !!maestro,
    required: true,
    detail: maestro ? ((await version('maestro', ['--version'])) ?? maestro) : 'not found',
    fix: 'curl -fsSL "https://get.maestro.mobile.dev" | bash   (or brew install maestro)',
  });
  const java = await which('java');
  checks.push({
    name: 'Java (Maestro needs it)',
    ok: !!java,
    required: !!maestro,
    detail: java ?? 'not found',
    fix: 'brew install openjdk',
  });
  const ffmpeg = await which('ffmpeg');
  checks.push({
    name: 'ffmpeg (parity GIF)',
    ok: !!ffmpeg,
    required: false,
    detail: ffmpeg ?? 'not found: `nativeany report` still writes the HTML board',
    fix: 'brew install ffmpeg',
  });
  const xcodegen = await which('xcodegen');
  checks.push({
    name: 'XcodeGen (optional, project for the native app)',
    ok: !!xcodegen,
    required: false,
    detail: xcodegen ?? 'not found: the swiftc fast path works without it',
    fix: 'brew install xcodegen',
  });
  const free = fs.statfsSync ? fs.statfsSync(process.cwd()) : null;
  if (free) {
    const gb = (free.bavail * free.bsize) / 1e9;
    checks.push({
      name: 'free disk (cwd)',
      ok: gb > 10,
      required: false,
      detail: `${gb.toFixed(1)} GB (an RN Release build + DerivedData needs about 5-8 GB)`,
    });
  }
  return checks;
}

export function formatChecks(checks: Check[]): string {
  return checks
    .map((k) => {
      const mark = k.ok ? c.green('ok  ') : k.required ? c.red('FAIL') : c.yellow('warn');
      const fix = !k.ok && k.fix ? `\n        ${c.dim(`fix: ${k.fix}`)}` : '';
      return `  ${mark} ${k.name.padEnd(50)} ${c.dim(k.detail)}${fix}`;
    })
    .join('\n');
}

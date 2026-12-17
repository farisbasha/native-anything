#!/usr/bin/env node
// Run slow, independent CI checks side by side in one job, without losing which one failed.
//   node scripts/ci-bg.mjs start <name> -- <command> [args...]   start it, return at once
//   node scripts/ci-bg.mjs wait <name> [--timeout <seconds>]     print its log, exit with its exit code
// Each check keeps its own named step (the `wait`), so a red step still names exactly what failed. `wait` fails when the
// check was never started, died without an exit code, or runs longer than the timeout: it never passes by default.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const dir = path.join(process.env.RUNNER_TEMP || os.tmpdir(), 'rwa-ci-bg');
const [cmd, name, ...rest] = process.argv.slice(2);
if (!['start', 'run', 'wait'].includes(cmd) || !/^[a-z0-9-]+$/.test(name ?? '')) {
  console.error('usage: ci-bg.mjs start <name> -- <command...> | wait <name> [--timeout <seconds>]');
  process.exit(1);
}
const at = (ext) => path.join(dir, `${name}.${ext}`);
const read = (ext) => (fs.existsSync(at(ext)) ? fs.readFileSync(at(ext), 'utf8') : '');

if (cmd === 'start') {
  const argv = rest[0] === '--' ? rest.slice(1) : [];
  if (!argv.length) {
    console.error('ci-bg: no command after --');
    process.exit(1);
  }
  fs.mkdirSync(dir, { recursive: true });
  for (const ext of ['exit', 'log', 'pid']) fs.rmSync(at(ext), { force: true });
  const log = fs.openSync(at('log'), 'w');
  const child = spawn(process.execPath, [import.meta.filename ?? process.argv[1], 'run', name, '--', ...argv], {
    detached: true,
    stdio: ['ignore', log, log],
  });
  fs.writeFileSync(at('pid'), String(child.pid));
  child.unref();
  console.log(`started ${name}: ${argv.join(' ')}`);
} else if (cmd === 'run') {
  const t0 = Date.now();
  const done = (code) => {
    fs.writeFileSync(at('exit.tmp'), `${code} ${Math.round((Date.now() - t0) / 1000)}`);
    fs.renameSync(at('exit.tmp'), at('exit')); // whole or absent, never half written
  };
  const child = spawn(rest[1], rest.slice(2), { stdio: 'inherit' });
  child.on('error', (e) => {
    console.error(String(e));
    done(127);
  });
  child.on('exit', (code) => done(code ?? 1)); // killed by a signal: a failure
} else {
  const i = rest.indexOf('--timeout');
  const limit = (i >= 0 ? Number(rest[i + 1]) : 600) * 1000;
  const pid = Number(read('pid'));
  const alive = () => {
    try {
      process.kill(pid, 0);
      return true;
    } catch {
      return false;
    }
  };
  const fail = (why) => {
    process.stdout.write(read('log'));
    console.log(`::error title=${name}::${why}`);
    process.exit(1);
  };
  if (!pid) fail(`${name} was never started`);
  const t0 = Date.now();
  while (!fs.existsSync(at('exit'))) {
    // the exit file is written just before the process ends, so look once more after it is gone
    if (!alive() && !fs.existsSync(at('exit'))) fail(`${name} died without an exit code`);
    if (!(Date.now() - t0 < limit)) {
      try {
        process.kill(-pid, 'SIGKILL');
      } catch {}
      fail(`${name} did not finish in ${limit / 1000} s`);
    }
    await new Promise((r) => setTimeout(r, 200));
  }
  const [code, seconds] = read('exit').split(' ').map(Number);
  if (code !== 0) fail(`${name} failed with exit code ${code}`);
  process.stdout.write(read('log'));
  console.log(`${name} passed in ${seconds} s`);
}

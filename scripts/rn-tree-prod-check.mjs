// Proves that a production export of an Expo port does not contain the in-app tree source.
//
//   node scripts/rn-tree-prod-check.mjs <expo-app-dir>
//
// Runs `npx expo export --platform android` with EXPO_PUBLIC_RWA_TREE=1 set (the worst case: the flag on, but
// a production bundle, where Metro folds `__DEV__` to false) and fails when any output bundle holds one of the
// module's markers. Run it in CI of the port or by hand on the Linux box.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const MARKERS = ['rwa.rn-tree.v0', 'rwa-rn-tree', '__RWA_TREE__'];
const dir = process.argv[2];
if (!dir) {
  console.error('usage: node scripts/rn-tree-prod-check.mjs <expo-app-dir>');
  process.exit(2);
}
const out = fs.mkdtempSync(path.join(os.tmpdir(), 'rwa-prod-check-'));
try {
  execFileSync('npx', ['expo', 'export', '--platform', 'android', '--output-dir', out], {
    cwd: dir,
    stdio: 'inherit',
    env: { ...process.env, CI: '1', NODE_ENV: 'production', EXPO_PUBLIC_RWA_TREE: '1' },
  });
  const hits = [];
  const walk = (d) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) walk(p);
      else if (/\.(hbc|js|bundle)$/.test(e.name)) {
        const buf = fs.readFileSync(p).toString('latin1');
        for (const m of MARKERS) if (buf.includes(m)) hits.push(`${path.relative(out, p)}: ${m}`);
      }
    }
  };
  walk(out);
  if (hits.length) {
    console.error(`FAIL: the production bundle contains the in-app tree source:\n  ${hits.join('\n  ')}`);
    process.exitCode = 1;
  } else console.log('ok: no rwa-rn-tree marker in the production bundle');
} finally {
  fs.rmSync(out, { recursive: true, force: true });
}

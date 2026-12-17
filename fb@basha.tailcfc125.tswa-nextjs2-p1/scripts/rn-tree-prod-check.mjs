// Proves that a production export of an Expo port does not contain the in-app tree source.
//
//   node scripts/rn-tree-prod-check.mjs <expo-app-dir> [--control]
//
// --control also exports a DEV bundle with the flag on and requires the markers to be found there, so a pass cannot
// come from markers that no longer exist in the module (a check that can never fail proves nothing).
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
const control = process.argv.includes('--control');
if (!dir) {
  console.error('usage: node scripts/rn-tree-prod-check.mjs <expo-app-dir> [--control]');
  process.exit(2);
}

/** Exports the app (production or dev bundle) with the flag on and returns the marker hits and what was scanned. */
function exportAndScan(dev) {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'rwa-prod-check-'));
  try {
    execFileSync(
      'npx',
      ['expo', 'export', '--platform', 'android', '--output-dir', out, ...(dev ? ['--dev', '--no-minify'] : [])],
      {
        cwd: dir,
        stdio: 'inherit',
        env: { ...process.env, CI: '1', NODE_ENV: dev ? 'development' : 'production', EXPO_PUBLIC_RWA_TREE: '1' },
      },
    );
    const hits = [];
    const scanned = [];
    const walk = (d) => {
      for (const e of fs.readdirSync(d, { withFileTypes: true })) {
        const p = path.join(d, e.name);
        if (e.isDirectory()) walk(p);
        else if (/\.(hbc|js|bundle)$/.test(e.name)) {
          const buf = fs.readFileSync(p).toString('latin1');
          scanned.push(`${path.relative(out, p)} (${buf.length} bytes)`);
          for (const m of MARKERS) if (buf.includes(m)) hits.push(`${path.relative(out, p)}: ${m}`);
        }
      }
    };
    walk(out);
    return { hits, scanned };
  } finally {
    fs.rmSync(out, { recursive: true, force: true });
  }
}

const prod = exportAndScan(false);
console.log(`production export scanned: ${prod.scanned.join(', ') || 'NOTHING'}`);
if (prod.scanned.length === 0) {
  console.error('FAIL: no bundle was found in the export, so nothing was checked');
  process.exitCode = 1;
} else if (prod.hits.length) {
  console.error(`FAIL: the production bundle contains the in-app tree source:\n  ${prod.hits.join('\n  ')}`);
  process.exitCode = 1;
} else console.log('ok: no rwa-rn-tree marker in the production bundle');

if (control) {
  const dev = exportAndScan(true);
  console.log(`control (dev bundle) scanned: ${dev.scanned.join(', ') || 'NOTHING'}`);
  if (dev.hits.length === 0) {
    console.error('FAIL (control): the dev bundle with the flag on does not contain the module either, so the markers prove nothing');
    process.exitCode = 1;
  } else console.log(`ok (control): the dev bundle holds the module, markers found: ${[...new Set(dev.hits.map((h) => h.split(': ')[1]))].join(', ')}`);
}

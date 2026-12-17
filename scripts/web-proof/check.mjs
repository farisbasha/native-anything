#!/usr/bin/env node
// Conformance check for web proof folders (docs/web-proofs.md): every packs/*/examples/*/web-proof.json is well formed and the
// files it names exist. Usage: node scripts/web-proof/check.mjs [pair-dir ...]   (default: every web proof folder)
import fs from 'node:fs';
import path from 'node:path';
import { listProofs } from './plan.mjs';

const root = path.resolve(import.meta.dirname, '../..');
const DEVICES = ['galaxy-a22-5g', 'iphone-16', 'desktop-1280'];
const FAIL_ON = ['any', 'none'];
const dirs = process.argv.length > 2 ? process.argv.slice(2).map((d) => path.resolve(d)) : listProofs(root).map((p) => path.join(root, p.dir));
let bad = 0;
const fail = (d, msg) => {
  console.error(`FAIL ${path.relative(root, d)}: ${msg}`);
  bad++;
};
const ids = new Set();
for (const d of dirs) {
  let p;
  try {
    p = JSON.parse(fs.readFileSync(path.join(d, 'web-proof.json'), 'utf8'));
  } catch (e) {
    fail(d, `web-proof.json: ${e.message}`);
    continue;
  }
  const before = bad;
  if (p.schema !== 0) fail(d, 'schema must be 0');
  for (const k of ['id', 'title', 'pack', 'flow', 'portDir', 'buildOriginal', 'buildPort'])
    if (typeof p[k] !== 'string' || !p[k]) fail(d, `needs a string "${k}"`);
  if (!/^[a-z0-9][a-z0-9-]*$/.test(p.id ?? '')) fail(d, 'id must be kebab-case');
  if (ids.has(p.id)) fail(d, `duplicate id ${p.id}`);
  ids.add(p.id);
  for (const k of ['from', 'to']) if (typeof p[k]?.framework !== 'string') fail(d, `"${k}.framework" is required`);
  if (!Array.isArray(p.devices) || p.devices.length === 0 || p.devices.some((x) => !DEVICES.includes(x))) fail(d, `devices must be a non-empty list of ${DEVICES.join(', ')}`);
  if (!FAIL_ON.includes(p.failOn ?? 'any')) fail(d, `failOn must be one of ${FAIL_ON.join(', ')}`);
  if (p.mockApi && (typeof p.mockApi.script !== 'string' || !Number.isInteger(p.mockApi.port))) fail(d, 'mockApi needs a "script" and an integer "port"');
  if (p.app !== undefined && !/^[a-z0-9][a-z0-9-]*$/.test(p.app)) fail(d, 'app must be a lower-case slug');
  // Every proof of a pack after its first one names its application: without that the ledger would read it as the first one's.
  const siblings = listProofs(root).filter((x) => x.pack === p.pack && path.join(root, x.dir) !== d);
  if (p.app === undefined && siblings.some((x) => x.app === undefined)) fail(d, `another proof of ${p.pack} has no "app" either: name this application ("app": "my-app")`);
  if (p.app !== undefined && siblings.some((x) => x.app === p.app)) fail(d, `another proof of ${p.pack} has the same "app"`);
  for (const k of ['portServer', 'originalServer']) {
    const v = p[k];
    if (!v) continue;
    if (typeof v.script !== 'string' || !Number.isInteger(v.port)) fail(d, `${k} needs a "script" and an integer "port"`);
    if (v.startSeconds !== undefined && (!Number.isInteger(v.startSeconds) || v.startSeconds < 1 || v.startSeconds > 600)) fail(d, `${k}.startSeconds must be an integer from 1 to 600`);
    if (v.port === p.mockApi?.port) fail(d, `${k} and mockApi need different ports`);
  }
  // portServer and originalServer may share a port: the two sides are captured one after the other (in separate jobs on the
  // hosted run), and a site that writes absolute addresses (WordPress) needs the port at the original's address.
  const noJs = p.pageChecks?.withoutJavaScript;
  if (p.pageChecks !== undefined) {
    if (typeof p.pageChecks !== 'object' || (p.pageChecks.console !== undefined && typeof p.pageChecks.console !== 'boolean')) fail(d, 'pageChecks is { "console": true|false, "withoutJavaScript": [states] }');
    if (noJs !== undefined && (!Array.isArray(noJs) || noJs.length === 0)) fail(d, 'pageChecks.withoutJavaScript must be a non-empty list of state names');
  }
  if (p.stack !== undefined) {
    if (!Array.isArray(p.stack)) fail(d, '"stack" must be a list of { id, version, package? }');
    else
      for (const [i, e] of p.stack.entries())
        if (typeof e?.id !== 'string' || !e.id || (e.package !== undefined && (typeof e.package !== 'string' || !e.package)))
          fail(d, `stack[${i}] needs an "id" and, when given, a "package" (npm name read from the port's node_modules for the ledger)`);
  }
  if (p.original !== undefined) {
    const o = p.original;
    if (typeof o?.repo !== 'string' || !/^https:\/\//.test(o.repo)) fail(d, 'original.repo must be the https URL of the original');
    if (typeof o?.sha !== 'string' || !/^[0-9a-f]{40}$/.test(o.sha)) fail(d, 'original.sha must be the full 40-character commit');
    else {
      const script = fs.existsSync(path.join(d, p.buildOriginal ?? '')) ? fs.readFileSync(path.join(d, p.buildOriginal), 'utf8') : '';
      if (!script.includes(o.sha)) fail(d, `original.sha ${o.sha} does not appear in ${p.buildOriginal}: the recorded original must be the one that is built`);
    }
  }
  if (p.reset !== undefined && (typeof p.reset !== 'string' || !p.reset)) fail(d, '"reset" must name a script (run as <script> original|port before every capture run)');
  for (const f of [p.flow, p.buildOriginal, p.buildPort, p.mockApi?.script, p.portServer?.script, p.originalServer?.script, p.reset, `${p.portDir}/`, 'README.md'].filter(Boolean))
    if (!fs.existsSync(path.join(d, f))) fail(d, `missing ${f}`);
  for (const s of [p.buildOriginal, p.buildPort, p.portServer?.script, p.originalServer?.script, p.reset])
    if (s && fs.existsSync(path.join(d, s)) && !(fs.statSync(path.join(d, s)).mode & 0o100)) fail(d, `${s} is not executable`);
  if (p.pack && !fs.existsSync(path.join(root, 'packs', p.pack, 'pack.yaml'))) fail(d, `pack ${p.pack} does not exist in packs/`);
  const build = fs.existsSync(path.join(d, p.buildPort ?? '')) ? fs.readFileSync(path.join(d, p.buildPort), 'utf8') : '';
  if (build && !build.includes('RWA_FRESH'))
    fail(d, `${p.buildPort} must honour RWA_FRESH=1 (the monthly fresh run: install the newest versions the ranges allow, lockfile ignored; see templates/web-proof/build-port.sh.tpl)`);
  const orig = fs.existsSync(path.join(d, p.buildOriginal ?? '')) ? fs.readFileSync(path.join(d, p.buildOriginal), 'utf8') : '';
  if (orig && !/[0-9a-f]{40}/.test(orig)) fail(d, `${p.buildOriginal} must pin the original at a full 40-character commit SHA`);
  for (const f of p.flow ? [p.flow] : []) {
    try {
      const flow = JSON.parse(fs.readFileSync(path.join(d, f), 'utf8'));
      if (!Array.isArray(flow.states) || flow.states.length === 0) fail(d, `${f}: "states" must be a non-empty array`);
      for (const n of Array.isArray(noJs) ? noJs : [])
        if (!flow.states?.some((x) => x.name === n)) fail(d, `pageChecks.withoutJavaScript names "${n}", which is not a state of ${f}`);
    } catch (e) {
      fail(d, `${f}: ${e.message}`);
    }
  }
  if (bad === before) console.log(`ok   ${p.id}`);
}
process.exit(bad ? 1 : 0);

import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

import { VERSION } from '../cli-help.js';
import type { Mode } from '../core/harness/plan.js';
import type { ItemResult, ModeOutcome, ModeRunner, ProveFinding } from '../core/harness/prove.js';
import { unitSelector } from '../core/harness/prove.js';
import { loadApiConfig } from '../modes/api/config.js';
import { loadCorpus } from '../modes/api/corpus/load.js';
import { PROBE_KINDS } from '../modes/api/corpus/probes.js';
import { runApiParity } from '../modes/api/parity.js';
import type { Waiver } from '../modes/api/types.js';

const cli = path.join(import.meta.dirname, '..', 'cli.js');
/** The runners call the direct comparison; inside a migration `rwa prove` would otherwise prove plan units. */
const DIRECT = { ...process.env, RWA_PROVE_DIRECT: '1' };

/**
 * API mode: one replay of the whole corpus on freshly reset OLD and NEW (requests depend on each other), then the
 * items of each unit are read from the report. Harness waivers are added to the config's in memory: the config file
 * is never edited.
 */
export const apiRunner: ModeRunner = async (a) => {
  const cfg = loadApiConfig(a.configFile);
  cfg.outDir = a.runDir;
  cfg.waivers = [...cfg.waivers, ...(a.waivers as unknown as Waiver[])];
  let held: { seed: string; kinds: string[]; note?: string } | undefined;
  if (a.heldout) {
    const visible = new Set(cfg.probes.enabled ? (cfg.probes.kinds ?? PROBE_KINDS) : []);
    const unseen = PROBE_KINDS.filter((k) => !visible.has(k));
    const kinds = seededPick(unseen, Math.max(1, Math.ceil(unseen.length / 2)), a.heldout.seed);
    held = {
      seed: a.heldout.seed,
      kinds,
      note: unseen.length
        ? undefined
        : 'every probe kind is already in the visible corpus: no held-out probes',
    };
    if (kinds.length)
      cfg.probes = {
        ...cfg.probes,
        enabled: true,
        kinds,
        maxPerRequest: Math.max(cfg.probes.maxPerRequest, 4),
      };
  }
  const out = await runApiParity(cfg, { toolVersion: VERSION, failOn: 'none', write: true });
  const all = (out.report.results ?? []) as { id: string; status: string }[];
  const isProbe = (id: string) => id.startsWith('probe/');
  // held-out probes are scored on their own and never count for a unit
  const results = held ? all.filter((r) => !isProbe(r.id)) : all;
  let heldout: ModeOutcome['heldout'];
  if (held) {
    const probes = all.filter((r) => isProbe(r.id));
    const ratio = (xs: { status: string }[]) =>
      xs.length ? xs.filter((x) => x.status === 'pass').length / xs.length : 1;
    heldout = {
      seed: held.seed,
      probes: probes.length,
      visible: ratio(results),
      held_out: ratio(probes),
      failing: probes.filter((p) => p.status !== 'pass').map((p) => p.id),
      ...(held.note ? { note: held.note } : {}),
    };
  }
  // a visible probe (probes enabled in the config) belongs to the unit of the request it was made from
  const probeOf = new Map(loadCorpus(cfg).probes.map((p) => [p.id, p.probe?.of]));
  const items: ItemResult[] = results.map((r) => ({
    id: r.id,
    status: r.status === 'pass' ? 'pass' : 'fail',
    ...(probeOf.get(r.id) ? { of: probeOf.get(r.id) } : {}),
  }));
  const findings: ProveFinding[] = out.findings
    .filter((f) => !f.noise && !(held && isProbe(f.step)))
    .map((f) => ({
      id: f.id,
      item: f.step,
      severity: f.severity,
      summary: f.summary,
      hint: f.fixHint,
      waiver: f.waiver,
    }));
  const nf = out.report.noiseFloor as { status?: string; runs?: number; differing?: number } | undefined;
  const rig = {
    seed: {
      ok: !!(cfg.old.reset && cfg.new.reset),
      detail:
        cfg.old.reset && cfg.new.reset
          ? 'both sides have a reset command, run before every replay'
          : 'old.reset and new.reset are both needed: the same data must reach both sides',
    },
    noise: {
      ok: nf?.status === 'measured',
      detail:
        nf?.status === 'measured'
          ? `original run ${nf.runs} times, ${nf.differing} request(s) differ`
          : 'set noiseRuns of at least 1 in the config so the original is compared with itself',
    },
  };
  return { items, findings, fresh: true, report: path.join(a.runDir, 'parity-report.v0.json'), rig, heldout };
};

/** `n` items of `xs` chosen by `seed` (deterministic for one seed, unknowable before it is drawn). */
function seededPick<T>(xs: readonly T[], n: number, seed: string): T[] {
  let h = 2166136261;
  for (const ch of seed) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  const rnd = () => {
    h = (Math.imul(h ^ (h >>> 15), 2246822507) + 0x9e3779b9) >>> 0;
    return h / 2 ** 32;
  };
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a.slice(0, n);
}

/** Last JSON array or object printed on stdout. */
function lastJson(stdout: string): unknown {
  const start = Math.max(stdout.lastIndexOf('\n['), stdout.startsWith('[') ? 0 : -1);
  try {
    return JSON.parse(stdout.slice(start < 0 ? 0 : start));
  } catch {
    return undefined;
  }
}

/** App mode: the existing screen proof with a fresh reference capture (--refresh) for every screen of the units. */
export const appRunner: ModeRunner = async (a) => {
  const screens = [...new Set(a.units.flatMap((u) => unitSelector('app', u)))];
  const r = spawnSync(
    process.execPath,
    [cli, 'parity', ...screens, '--config', a.configFile, '--refresh', '--json'],
    {
      cwd: a.root,
      env: DIRECT,
      encoding: 'utf8',
      maxBuffer: 64 * 1024 * 1024,
    },
  );
  fs.writeFileSync(path.join(a.runDir, 'compare.log'), `${r.stdout}\n${r.stderr}`);
  const recs = lastJson(r.stdout) as { screen: string; status: string; reasons?: string[] }[] | undefined;
  if (!Array.isArray(recs))
    return {
      items: [],
      findings: [],
      fresh: false,
      error: `the screen comparison failed (exit ${r.status}): ${r.stderr.trim().split('\n').at(-1) ?? ''}`,
    };
  let rig: ModeOutcome['rig'];
  if (a.rig) {
    const cfg = JSON.parse(fs.readFileSync(a.configFile, 'utf8')) as { seed?: string };
    const nf = spawnSync(
      process.execPath,
      [cli, 'parity', '--noise-floor', ...screens, '--config', a.configFile],
      {
        cwd: a.root,
        env: DIRECT,
        encoding: 'utf8',
      },
    );
    rig = {
      seed: {
        ok: !!cfg.seed,
        detail: cfg.seed
          ? `seed: ${cfg.seed}`
          : 'set "seed" in the config: the same fixture data in both apps',
      },
      noise: {
        ok: nf.status === 0,
        detail: nf.status === 0 ? 'noise floor measured' : `the noise-floor run exited ${nf.status}`,
      },
    };
  }
  return {
    rig,
    items: recs.map((x) => ({ id: x.screen, status: x.status === 'pass' ? 'pass' : 'fail' })),
    findings: recs
      .filter((x) => x.status !== 'pass')
      .map((x) => ({
        id: `screen:${x.screen}`,
        item: x.screen,
        severity: 'high',
        summary: (x.reasons ?? [x.status]).join('; '),
      })),
    fresh: true,
  };
};

/**
 * Web mode: captures both sides fresh with the flow file (plan.targets.original and .port: URL or built folder), then
 * the structural compare per state.
 */
export const webRunner: ModeRunner = async (a) => {
  const t = (a.plan as { targets?: { original?: string; port?: string } }).targets;
  if (!t?.original || !t.port)
    return {
      items: [],
      findings: [],
      fresh: false,
      error: 'web mode needs plan.targets.original and plan.targets.port',
    };
  const states = [...new Set(a.units.flatMap((u) => unitSelector('web', u)))];
  const dirs = { original: path.join(a.runDir, 'original'), port: path.join(a.runDir, 'port') };
  for (const side of ['original', 'port'] as const) {
    const r = spawnSync(
      process.execPath,
      [cli, 'web', 'capture', t[side] as string, '--flow', a.configFile, '--out', dirs[side]],
      {
        cwd: a.root,
        encoding: 'utf8',
      },
    );
    if (r.status !== 0)
      return {
        items: [],
        findings: [],
        fresh: false,
        error: `web capture of ${side} failed: ${r.stderr.trim().split('\n').at(-1) ?? ''}`,
      };
  }
  let rig: ModeOutcome['rig'];
  if (a.rig) {
    const again = path.join(a.runDir, 'original-2');
    spawnSync(process.execPath, [cli, 'web', 'capture', t.original, '--flow', a.configFile, '--out', again], {
      cwd: a.root,
    });
    const same = spawnSync(process.execPath, [cli, 'web', 'compare', dirs.original, again], { cwd: a.root });
    rig = {
      seed: {
        ok: true,
        detail: 'every web state starts from a fresh page load with the clock frozen and Math.random seeded',
      },
      noise: {
        ok: same.status === 0,
        detail:
          same.status === 0
            ? 'two captures of the original match'
            : 'two captures of the original differ: fix the flow (waits, data) first',
      },
    };
  }
  const items: ItemResult[] = [];
  const findings: ProveFinding[] = [];
  for (const s of states) {
    const r = spawnSync(process.execPath, [cli, 'web', 'compare', dirs.original, dirs.port, '--state', s], {
      cwd: a.root,
      encoding: 'utf8',
    });
    items.push({ id: s, status: r.status === 0 ? 'pass' : 'fail' });
    if (r.status !== 0)
      findings.push({
        id: `state:${s}`,
        item: s,
        severity: 'high',
        summary: r.stdout.trim().split('\n').slice(-3).join(' | '),
      });
  }
  return { items, findings, fresh: true, rig };
};

export const RUNNERS: Record<Mode, ModeRunner> = { api: apiRunner, app: appRunner, web: webRunner };

export type { ModeOutcome };

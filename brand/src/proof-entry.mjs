// The numbers of one proof ledger entry, as the proof posters print them. One function derives them from the entry's own
// files (meta.json and report.json in the ledger folder, the report checked against the sha256 meta.json records), and
// three places use it: `node build.mjs facts` writes the snapshot (posters/proof-entries.json) the posters render from,
// `node build.mjs` and `node build.mjs --check` compare the snapshot with the ledger whenever a ledger folder is present,
// and scripts/check-proofs.mjs (CI, after `rwa ledger pull`) fails when they disagree. Nothing on a proof poster is typed.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export const PROOF_ENTRIES_SCHEMA = 'rewrite-anything/poster-proof-entries@1';

/** The ledger folder: `RWA_LEDGER`, else `<root>/proofs` (what `rwa ledger pull` writes); undefined when neither exists. */
export function ledgerDir(root) {
  const c = process.env.RWA_LEDGER ?? path.join(root, 'proofs');
  return fs.existsSync(c) && fs.statSync(c).isDirectory() ? path.resolve(c) : undefined;
}

/** "account@desktop-1280" -> ["account", "desktop-1280"] */
const split = (id) => {
  const i = id.lastIndexOf('@');
  return i < 0 ? [id, ''] : [id.slice(0, i), id.slice(i + 1)];
};

/**
 * Derive the poster numbers of ledger entry `key` (`<pack>/<folder>`) from `dir`. Throws when the entry is missing, its
 * report does not match the recorded sha256, or the report lacks what a proof poster prints.
 */
export function deriveProofEntry(dir, key) {
  const base = path.join(dir, ...key.split('/'));
  if (!fs.existsSync(path.join(base, 'meta.json'))) throw new Error(`proof ledger entry ${key} not found in ${dir}`);
  const meta = JSON.parse(fs.readFileSync(path.join(base, 'meta.json'), 'utf8'));
  const raw = fs.readFileSync(path.join(base, meta.report?.file ?? 'report.json'));
  const sha256 = crypto.createHash('sha256').update(raw).digest('hex');
  if (sha256 !== meta.report?.sha256) throw new Error(`proof ledger entry ${key}: report.json sha256 ${sha256} is not the recorded ${meta.report?.sha256}`);
  const r = JSON.parse(raw.toString('utf8'));
  const results = r.results ?? [];
  if (!results.length) throw new Error(`proof ledger entry ${key}: the report has no results`);
  const viewports = [...new Set(results.map((x) => split(x.id)[1]))].sort();
  const states = [...new Set(results.map((x) => split(x.id)[0]))].sort();
  // every state at every viewport, or the "N states x M viewports" wording would be wrong
  if (states.length * viewports.length !== results.length) throw new Error(`proof ledger entry ${key}: ${results.length} results are not ${states.length} states x ${viewports.length} viewports`);
  const cov = results.map((x) => x.metrics?.structure?.coverage);
  if (cov.some((c) => typeof c !== 'number')) throw new Error(`proof ledger entry ${key}: a result has no structure coverage`);
  const px = results.map((x) => x.metrics?.diffPx);
  if (px.some((p) => typeof p !== 'number')) throw new Error(`proof ledger entry ${key}: a result has no differing-pixel count`);
  const nf = r.noiseFloor ?? {};
  const s = r.summary ?? {};
  return {
    key,
    pack: meta.pack,
    application: meta.app ?? null,
    result: meta.result,
    verdict: s.verdict ?? null,
    pass: s.pass,
    total: s.total,
    waivers: meta.waivers ?? 0,
    states: states.length,
    viewports,
    // the lowest structure coverage of any state, in percent (100 when every element of every state was matched)
    structurePct: Math.floor(Math.min(...cov) * 1000) / 10,
    // the most differing pixels in any state, and the budget the noise floor set (the original against itself)
    diffPxMax: Math.max(...px),
    pixelBudgetPx: r.comparator?.thresholds?.pixelBudgetPx ?? null,
    pixelBudgetSource: r.comparator?.thresholds?.pixelBudgetSource ?? null,
    noiseFloorPx: nf.status === 'measured' ? (nf.worstClusterPx ?? null) : null,
    consoleClean: results.every((x) => x.metrics?.console === 'pass'),
    // each state's own result, so a poster can show only a capture of a state that passed
    stateResults: Object.fromEntries(results.map((x) => [x.id, x.status]).sort(([a], [b]) => a.localeCompare(b))),
    run: { id: String(meta.run?.id), url: meta.run?.url, workflow: meta.run?.workflow ?? null, date: key.split('/')[1].slice(0, 10) },
    provenance: meta.provenance ?? null,
    original: { repo: meta.original?.repo ?? null, sha: meta.original?.sha ?? null },
    reportSha256: sha256,
  };
}

/** Differences between a snapshot entry and the ledger's, as "field: snapshot X, ledger Y" lines (empty when equal). */
export function diffProofEntry(snap, live) {
  const out = [];
  const walk = (a, b, p) => {
    if (a && b && typeof a === 'object' && typeof b === 'object') {
      for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) walk(a[k], b[k], p ? `${p}.${k}` : k);
    } else if (JSON.stringify(a) !== JSON.stringify(b)) out.push(`${p}: snapshot ${JSON.stringify(a)}, ledger ${JSON.stringify(b)}`);
  };
  walk(snap, live, '');
  return out;
}

// The data layer of the site: everything a page shows about packs, proofs and trust is read here, from committed
// files and the proof ledger, and nowhere else. Pages are rendered from this model (render.mjs); nothing is typed twice.
import fs from 'node:fs';
import path from 'node:path';

const readJson = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));
const exists = (p) => fs.existsSync(p);

/** "Express to Fastify" -> { from: 'Express', to: 'Fastify' }; falls back to the framework ids. */
export function sides(title, from, to) {
  const parts = title.split(' to ');
  if (parts.length === 2) return { from: parts[0], to: parts[1] };
  return { from: from.framework, to: to.framework };
}

/** What a result counts, by pack kind. */
export function unitOf(manifest) {
  if (manifest.mode === 'api') return 'checks';
  return manifest.driver === 'web' ? 'states' : 'screens';
}

const firstLine = (md, re) => re.exec(md)?.[1]?.trim();

/** API result ids by kind (the same split the posters show). */
export function apiCounts(results) {
  const c = { request: 0, probe: 0, access: 0, db: 0 };
  for (const r of results ?? []) {
    if (r.id.startsWith('permission:')) c.access++;
    else if (r.id.startsWith('db:')) c.db++;
    else if (r.id.startsWith('probe/')) c.probe++;
    else c.request++;
  }
  return c;
}

function summaryOf(report) {
  if (!report?.summary) return undefined;
  const s = report.summary;
  return {
    total: s.total,
    pass: s.pass,
    close: s.close ?? 0,
    fail: s.fail ?? 0,
    candidate: s.candidate ?? 0,
    verdict: s.verdict,
    generated: report.generated ? String(report.generated).slice(0, 10) : undefined,
    noise: report.noiseFloor?.status ? { status: report.noiseFloor.status, total: report.noiseFloor.total, differing: report.noiseFloor.differing, runs: report.noiseFloor.runs } : undefined,
    waivers: (report.waivers ?? []).map((w) => ({ id: w.id, scope: w.scope, reason: w.reason })),
    covers: report.boundary?.covers ?? [],
    excludes: report.boundary?.excludes ?? [],
    notPassing: (report.results ?? []).filter((r) => r.status !== 'pass').map((r) => ({ id: r.id, status: r.status })),
    // What an API proof compared, by result id: access rules, database tables, edge-case probes, plain requests.
    counts: report.mode === 'api' ? apiCounts(report.results) : undefined,
    tool: report.tool,
  };
}

/**
 * The "## Known difference ..." sections of a pack's proof README: a difference between the two stacks that the pack
 * documents instead of hiding (the judge still counts it). Heading and first paragraph, relative links made absolute.
 */
export function knownDifferences(md, readmeRel, repo) {
  const dir = readmeRel.split('/').slice(0, -1).join('/');
  const abs = (t) => {
    if (/^(https?:|mailto:|#)/.test(t)) return t;
    const [file, hash] = t.split('#');
    const parts = [];
    for (const seg of `${dir}/${file}`.split('/')) {
      if (seg === '..') parts.pop();
      else if (seg && seg !== '.') parts.push(seg);
    }
    return `${repo}/blob/main/${parts.join('/')}${hash ? `#${hash}` : ''}`;
  };
  const out = [];
  const re = /(?:^|\n)##\s+(Known difference[^\n]*)\n+([\s\S]*?)(?=\n\s*\n|\n#|$)/gi;
  for (const m of md.matchAll(re)) {
    const text = m[2].replace(/\s*\n\s*/g, ' ').trim().replace(/\]\(([^)\s]+)\)/g, (_, t) => `](${abs(t)})`);
    out.push({ heading: m[1].trim(), text });
  }
  return out;
}

/** NO-GO gates: committed proof READMEs whose verdict line says NO-GO (pre-registered runs that did not pass). */
function noGoGates(root) {
  const out = [];
  const walk = (dir, depth) => {
    if (depth > 4) return;
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) walk(p, depth + 1);
      else if (e.name === 'README.md') {
        const md = fs.readFileSync(p, 'utf8');
        const verdict = /^\*\*(?:Verdict: )?NO-GO\.?\*\*[^\n]*/m.exec(md)?.[0];
        if (!verdict) continue;
        out.push({
          title: (firstLine(md, /^#\s+(.+)$/m) ?? e.name).replace(/, one run, NO-GO$/, '').replace(/, NO-GO$/, ''),
          verdict: verdict
            .replace(/\*\*/g, '')
            .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
            .replace(/^Verdict: /, '')
            .split(/(?<=\.)\s+/)
            .slice(0, 2)
            .join(' ')
            .trim(),
          path: path.relative(root, p).split(path.sep).join('/'),
        });
      }
    }
  };
  const packs = path.join(root, 'packs');
  for (const d of fs.readdirSync(packs)) if (exists(path.join(packs, d, 'proof'))) walk(path.join(packs, d, 'proof'), 0);
  return out.sort((a, b) => a.path.localeCompare(b.path));
}

/**
 * Planted defects of one pack with a decided result: the pack's own `DEFECTS.md` (`proof/`, else the first application's folder; the table `rwa pack done` reads, one row
 * per defect, Result `caught` or `missed`), else the committed seeded-defect run of its API rig
 * (`examples/api-<pack>/results/mutants.json`, every row except the unmodified baseline, predicted misses included). Lists written before a run and not yet scored count
 * as not run. Undefined when no committed file has a result.
 */
export function plantedDefects(root, id, newestDefectTable, notePaths) {
  // the first DEFECTS.md that exists, in the order `rwa pack done` looks: proof/, then one folder per application; scored by the
  // table `rwa pack done` reads: the newest section that cites a hosted run and lists every defect, else the first table
  const md = notePaths(root, id, 'DEFECTS.md').find((f) => exists(path.join(root, f)));
  if (md) {
    const t = newestDefectTable(fs.readFileSync(path.join(root, md), 'utf8'));
    const ri = t.header.indexOf('result');
    const results = ri < 0 ? [] : t.rows.map((r) => (r[ri] ?? '').toLowerCase().replace(/[*`]/g, '').trim().split(/\s/)[0] ?? '');
    const decided = results.filter((x) => x === 'caught' || x === 'missed');
    // `error`: the defect was run but nothing could be judged (the page did not load, the build failed, the defect was not in the build)
    const errors = results.filter((x) => x === 'error').length;
    if (decided.length) return { caught: decided.filter((x) => x === 'caught').length, total: decided.length, notRun: results.length - decided.length - errors, errors, source: md };
  }
  const rig = `examples/api-${id}/results/mutants.json`;
  if (exists(path.join(root, rig))) {
    // Every planted defect counts, those its author predicted would be missed too; only the unmodified baseline is no defect.
    const planted = (readJson(path.join(root, rig)).mutants ?? []).filter((x) => x.id !== 'baseline-unmodified');
    if (planted.length) return { caught: planted.filter((x) => x.caught === true).length, total: planted.length, notRun: 0, source: rig };
  }
  return undefined;
}

/** The loaded model. `dist` is the built CLI (`dist/src`), `requireLedger` makes a missing ledger an error. */
export async function loadModel({ root, dist, base, repo, requireLedger = false }) {
  const { buildCatalog } = await import(path.join(dist, 'core/packs/catalog.js'));
  const { parseManifest, declaredSurfaces } = await import(path.join(dist, 'core/packs/manifest.js'));
  const { notePaths } = await import(path.join(dist, 'core/packs/done.js'));
  const { newestDefectTable } = await import(path.join(dist, 'core/packs/defects-runs.js'));
  const { loadLedgerFor, decidingEntries, entryApp, entrySurface, PRIMARY_APP } = await import(path.join(dist, 'core/ledger/ledger.js'));
  const { shownEntry, shownBySurface } = await import(path.join(root, 'scripts/showcase.mjs'));
  const { loadWanted, wantedRows, CATEGORIES: wantedCategories } = await import(path.join(dist, 'core/packs/wanted.js'));
  const ledger = loadLedgerFor(root);
  if (requireLedger && !ledger.root) throw new Error('no proof ledger was read (run `rwa ledger pull`): the site would show every pack as experimental');
  const catalog = buildCatalog(root, { ledger });

  const packs = catalog.map((e) => {
    const m = parseManifest(fs.readFileSync(path.join(root, e.path, 'pack.yaml'), 'utf8'));
    if (!m.ok) throw new Error(`${e.path}/pack.yaml: ${m.errors.join('; ')}`);
    const manifest = m.manifest;
    const deciding = decidingEntries(ledger, e.id);
    // The numbers shown are the first application's newest deciding run on the showcase report's surface (scripts/showcase.mjs).
    const lib = { entryApp, PRIMARY_APP, entrySurface };
    const latest = shownEntry(deciding, lib, e.proof ? path.join(root, e.proof) : undefined);
    const bySurface = shownBySurface(deciding, lib);
    const committed = e.proof && exists(path.join(root, e.proof)) ? readJson(path.join(root, e.proof)) : undefined;
    // The attested report of the latest deciding run is the first source; the committed showcase report the fallback.
    const report = summaryOf(latest?.report ?? committed);
    const unit = unitOf(manifest);
    const { from, to } = sides(e.title, e.from, e.to);
    const proofReadme = ['proof/README.md'].map((r) => `${e.path}/${r}`).find((r) => exists(path.join(root, r)));
    const known = proofReadme ? knownDifferences(fs.readFileSync(path.join(root, proofReadme), 'utf8'), proofReadme, repo) : [];
    return {
      id: e.id,
      title: e.title,
      from,
      to,
      fromFramework: e.from.framework,
      toFramework: e.to.framework,
      mode: e.mode,
      driver: manifest.driver,
      unit,
      status: e.status,
      applications: e.applications ?? [],
      applicationsLine: e.applicationsLine ?? '',
      surfacesLine: e.surfacesLine ?? '',
      flags: e.flags,
      demotions: e.demotions ?? [],
      freshness: e.freshness,
      maintainers: e.maintainers,
      path: e.path,
      tested: { from: e.from.tested_versions, to: e.to.tested_versions },
      examples: manifest.examples,
      commands: manifest.commands ?? [],
      report,
      reportPath: e.proof,
      boardPath: manifest.proof?.board ? path.relative(root, path.resolve(root, e.path, manifest.proof.board)).split(path.sep).join('/') : undefined,
      proofReadme,
      knownDifferences: known,
      provenOn: e.provenOn,
      provenance: e.provenance,
      isolation: e.isolation,
      declaredSurfaces: declaredSurfaces(manifest),
      planted: plantedDefects(root, e.id, newestDefectTable, notePaths),
      surfaces: Object.fromEntries(Object.entries(bySurface).map(([k, x]) => [k, { pass: x.report?.summary?.pass, total: x.report?.summary?.total, run: x.meta.run.id }])),
      run: latest ? { id: latest.meta.run.id, url: latest.meta.run.url, key: latest.key, sha256: latest.meta.report.sha256, judge: latest.meta.judge.sha, workflow: latest.meta.run.workflow, provenance: latest.meta.provenance, stack: latest.meta.stack } : undefined,
      hasPoster: exists(path.join(root, `brand/posters/packs/pack-${e.id}.png`)),
      hasSkill: exists(path.join(root, e.path, 'SKILL.md')),
    };
  });
  const order = { stable: 0, verified: 1, experimental: 2 };
  packs.sort((a, b) => order[a.status] - order[b.status] || a.mode.localeCompare(b.mode) || a.title.localeCompare(b.title));

  const entries = ledger.entries.map((e) => ({
    key: e.key,
    pack: e.meta.pack,
    kind: e.meta.kind,
    result: e.meta.result,
    recorded: e.meta.recorded.slice(0, 10),
    provenance: e.meta.provenance,
    counts: e.counts,
    run: e.meta.run,
    judge: e.meta.judge.sha,
    sha256: e.meta.report.sha256,
    waivers: e.meta.waivers ?? 0,
    isolation: e.meta.isolation,
  }));

  const trust = {
    selftest: readJson(path.join(root, 'docs/trust/selftest.json')),
    comparators: ['comparator-web-pixel', 'comparator-a11y', 'comparator-flow']
      .filter((n) => exists(path.join(root, `docs/trust/${n}.json`)))
      .map((n) => ({ id: n, ...readJson(path.join(root, `docs/trust/${n}.json`)) })),
    // Every committed eval report, so a new suite or a re-score shows up without a site edit.
    evals: fs
      .readdirSync(path.join(root, 'docs/trust'))
      .filter((n) => n.endsWith('-eval.json'))
      .sort()
      .map((n) => ({ id: n.replace(/\.json$/, ''), ...readJson(path.join(root, 'docs/trust', n)) })),
  };
  const aa = path.join(root, 'docs/trust/aa-tolerance.md');
  const notAdopted = exists(aa) ? [{ title: firstLine(fs.readFileSync(aa, 'utf8'), /^#\s+(.+)$/m), path: 'docs/trust/aa-tolerance.md' }] : [];

  // The wanted catalogue: statuses joined from the same catalog and ledger as the packs above, never typed.
  const wantedFile = loadWanted(root);
  const wanted = wantedFile ? wantedRows(wantedFile, catalog) : [];

  return {
    base,
    repo,
    wanted,
    wantedCategories,
    version: readJson(path.join(root, 'package.json')).version,
    ledgerRead: Boolean(ledger.root),
    packs,
    entries,
    trust,
    notAdopted,
    noGo: noGoGates(root),
    proofPosters: proofPosters(root, packs),
  };
}

/** The proof posters (brand/captures.json entries of kind "proof") whose pack is verified: real captures with the run's result. */
function proofPosters(root, packs) {
  const f = path.join(root, 'brand/captures.json');
  if (!exists(f)) return [];
  return Object.entries(readJson(f))
    .filter(([id, c]) => c && c.kind === 'proof' && exists(path.join(root, `brand/posters/proof/${id}.png`)))
    .filter(([, c]) => packs.some((p) => p.id === c.pack && p.status !== 'experimental'))
    .map(([id, c]) => ({ id, pack: c.pack, application: c.application, credit: c.credit }));
}

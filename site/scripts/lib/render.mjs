// Pure renderers: model in, Markdown or JSON out. No file access, no dates, no randomness, so the output is a function
// of the committed files and the ledger. Colours, fonts and logos are not decided here (see site/src/styles/tokens.css).

const esc = (t) => String(t ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const cell = (t) => esc(t).replace(/\|/g, '\\|').replace(/\n/g, ' ');
const fm = (v) => JSON.stringify(String(v));

export const modeLabel = (m) => (m === 'api' ? 'backend (API)' : m === 'app' ? 'application' : m);
const pillOf = (s) => `<span class="pill ${s === 'experimental' ? 'warn' : 'ok'}">${s}</span>`;
const plural = (n, w) => `${n} ${w}`;

export function proofLine(p) {
  const r = p.report;
  if (!r) return 'no proof report yet';
  return `${r.pass} of ${r.total} ${p.unit} match`;
}

/** One row per pack for the "Pick your migration" matrix (src/generated/matrix.json). */
export function matrixRows(model) {
  const b = model.base;
  return model.packs.map((p) => ({
    id: p.id,
    from: p.from,
    to: p.to,
    mode: modeLabel(p.mode),
    status: p.status,
    verified: p.status !== 'experimental',
    pass: p.report?.pass ?? null,
    total: p.report?.total ?? null,
    unit: p.unit,
    proof: proofLine(p),
    applications: [p.applicationsLine, p.surfacesLine].filter(Boolean).join('; ') || null,
    provenOn: p.provenOn ?? p.report?.generated ?? null,
    page: `${b}/migrations/${p.id}/`,
    evidence: p.run?.url ?? null,
    report: p.reportPath ? `${model.repo}/blob/main/${p.reportPath}` : null,
  }));
}

const bullets = (xs) => xs.map((x) => `- ${esc(x)}`).join('\n');
// A run is stored as its URL (rwa pack catalog) or as its id: link either, show the id.
const appRunLink = (run, repo) => {
  const url = /^https?:/.test(String(run)) ? String(run) : `${repo}/actions/runs/${run}`;
  return `[${cell(url.split('/').pop())}](${url})`;
};
// "https://github.com/a/b (pinned in proof/PREREG.md)" -> the link, then the note as text.
const sourceLink = (src) => {
  const m = /^(\S+)\s*(.*)$/.exec(String(src).trim());
  const url = m?.[1] ?? '';
  const note = m?.[2] ?? '';
  return `[${esc(url)}](${esc(url)})${note ? ` ${esc(note)}` : ''}`;
};
// Long lists (hundreds of API results) stay short on the page; the report has them all.
const capped = (xs, n, more) => (xs.length > n ? [...xs.slice(0, n), more(xs.length - n)] : xs);

export function packPage(p, model) {
  const b = model.base;
  const r = p.report;
  const repoBlob = (rel) => `${model.repo}/blob/main/${rel}`;
  const L = [];
  L.push('---');
  L.push(`title: ${fm(p.title)}`);
  L.push(`description: ${fm(`${p.title}: what the ${p.from} to ${p.to} pack covers, the proof numbers, known gaps and the commands to start. ${p.status === 'experimental' ? (p.run ? 'Experimental: its newest proof in the ledger does not pass.' : 'Experimental: no reproduced proof yet.') : 'Verified by the proof ledger.'}`)}`);
  L.push(`slug: migrations/${p.id}`);
  L.push(`editUrl: ${model.repo}/edit/main/${p.path}/pack.yaml`);
  L.push('sidebar:');
  L.push(`  label: ${fm(p.title)}`);
  L.push('---', '');
  L.push(`${pillOf(p.status)} <span class="pill">${esc(modeLabel(p.mode))}</span>${p.flags.map((f) => ` <span class="pill warn">${esc(f)}</span>`).join('')}`, '');
  L.push(
    p.status === 'experimental'
      ? p.run
        ? `This pack is **experimental**: this project's own workflow proved it, and the newest proof in the ledger does not pass (${proofLine(p)}, [run ${cell(p.run.id)}](${p.run.url})), so it is not a promise. What differs is listed under known gaps below.`
        : `This pack is **experimental**: it is structurally valid, but no proof of it has been reproduced in this project's CI, so it is not a promise. ${r ? `A committed report exists: ${proofLine(p)}.` : 'There is no proof report yet.'}`
      : `This pack is **${p.status}**: the proof ledger holds a passing run that this project's own workflow made${p.provenance === 'attested' ? ' and attested' : ''}. The status is computed, not typed.`,
    '',
  );

  L.push('## At a glance', '', '| | |', '| --- | --- |');
  L.push(`| From | ${cell(p.from)} |`, `| To | ${cell(p.to)} |`, `| Kind | ${cell(modeLabel(p.mode))} |`);
  L.push(`| Result | ${r ? `**${proofLine(p)}**` : 'no proof report'} |`);
  if (p.applicationsLine) L.push(`| Applications | ${cell(p.applicationsLine)} |`);
  if (p.surfacesLine) L.push(`| Platforms | ${cell(p.surfacesLine)} |`);
  if (p.provenOn) L.push(`| Last proven | ${p.provenOn} |`);
  L.push(`| Maintainers | ${p.maintainers.map((m) => `[@${m}](https://github.com/${m})`).join(', ')} |`);
  L.push(`| Pack folder | [\`${p.path}\`](${model.repo}/tree/main/${p.path}) |`, '');

  if (p.hasPoster) {
    L.push(`<img class="on-light" src="${b}/posters/pack-${p.id}.png" width="1280" height="640" alt="${esc(p.title)}: ${esc(proofLine(p))}" loading="lazy"><img class="on-dark" src="${b}/posters/pack-${p.id}-dark.png" width="1280" height="640" alt="${esc(p.title)}: ${esc(proofLine(p))}" loading="lazy">`, '');
  }

  L.push('## The proof in numbers', '');
  if (r) {
    L.push(`- **${proofLine(p)}.** ${r.fail ? `${r.fail} fail` : '0 fail'}${r.close ? `, ${r.close} close` : ''}${r.candidate ? `, ${r.candidate} candidate` : ''}.`);
    if (r.noise) L.push(`- **Noise floor** (the original compared with itself): ${r.noise.status}${r.noise.total != null ? `, ${r.noise.differing} of ${r.noise.total} differ between runs${r.noise.runs ? ` (${r.noise.runs} runs)` : ''}` : ''}.`);
    L.push(`- **Waivers:** ${r.waivers.length === 0 ? 'none' : `${r.waivers.length}, each listed under known gaps below`}.`);
    if (r.generated) L.push(`- **Report written:** ${r.generated}${r.tool ? ` by ${esc(typeof r.tool === 'string' ? r.tool : (r.tool.name ?? 'rwa'))}` : ''}.`);
  } else {
    L.push('No proof report is committed for this pack, so there are no numbers to show.');
  }
  if (p.freshness?.items) L.push(`- **Recent runs:** ${p.freshness.items.passed} of ${p.freshness.items.total} items pass over the last ${plural(p.freshness.items.runs, p.freshness.items.runs === 1 ? 'run' : 'runs')}${p.freshness.flaky.length ? `; flaky (a different result with the same judge and port): ${capped(p.freshness.flaky.map((f) => `${esc(f.id)} (${f.passed} of ${f.runs})`), 8, (n) => `and ${n} more`).join(', ')}` : ''}.`);
  if (p.freshness?.changed?.length) L.push(`- **Changed when the judge or the port changed** (not flakiness: no difference between runs with the same inputs): ${plural(p.freshness.changed.length, p.freshness.changed.length === 1 ? 'item' : 'items')}, for example ${p.freshness.changed.slice(0, 3).map((f) => `${esc(f.id)} (${f.passed} of ${f.runs})`).join(', ')}.`);
  L.push('');

  if (p.applications.length) {
    L.push('### Applications this pack was proved on', '', '| Application | Surface | Result | Date | Run |', '| --- | --- | --- | --- | --- |');
    for (const a of p.applications) L.push(`| ${cell(a.name)} | ${cell(a.surface ?? '')} | ${cell(a.result)} | ${a.provenOn} | ${appRunLink(a.run, model.repo)} |`);
    L.push('');
  }

  L.push('## What is covered', '');
  L.push(r?.covers.length ? bullets(r.covers) : 'The report names no boundary. Read the pack folder for what its method handles.', '');

  L.push('## Known gaps', '');
  const gaps = [];
  if (p.knownDifferences?.length) {
    gaps.push('**Known differences** (between the two stacks, written up by the pack; the judge still counts them):', '');
    for (const k of p.knownDifferences) gaps.push(`- **${esc(k.heading.replace(/[.:]$/, ''))}.** ${k.text}`);
    gaps.push('');
  }
  if (r?.excludes.length) gaps.push('**Not compared by this proof:**', '', bullets(r.excludes), '');
  if (r?.waivers.length) gaps.push('**Waivers (differences excused on purpose, each with its reason):**', '', ...r.waivers.map((w) => `- \`${esc(w.id)}\` (${esc(w.scope)}): ${esc(w.reason)}`), '');
  if (r?.notPassing.length) gaps.push('**Not passing in the report:**', '', ...capped(r.notPassing.map((x) => `- \`${esc(x.id)}\`: ${esc(x.status)}`), 12, (n) => `- and ${n} more: every result is in the [proof report](${p.reportPath ? repoBlob(p.reportPath) : model.repo}).`), '');
  const notes = [...(p.freshness?.notes ?? []), ...(p.status === 'experimental' ? p.demotions : [])].filter((n) => !/no proof ledger was read/.test(n));
  if (notes.length) gaps.push('**Notes from the status check:**', '', bullets(notes), '');
  if (p.isolation === 'shared-user') gaps.push('- Ran on a hosted macOS simulator as the runner\'s own user, so a maintainer reads the port source before promotion.', '');
  if (p.proofReadme) gaps.push(`More detail, including honest failures along the way: [proof README](${repoBlob(p.proofReadme)}).`, '');
  L.push(gaps.length ? gaps.join('\n') : 'None are listed in the report.', '');

  L.push('## Start', '');
  L.push('```sh', 'npx rewrite-anything doctor', `npx rewrite-anything init --agent claude --pack ${p.id}   # or codex | cursor | copilot | all`, 'npx rewrite-anything start', 'npx rewrite-anything next', '```', '');
  L.push(p.status === 'experimental' ? 'This pack is experimental, so it is not in the npm package: run these from a checkout of the repository (`node dist/src/cli.js ...`) to use it. Then tell your agent to follow `rwa next`.' : 'Verified packs ship in the npm package. Tell your agent to follow `rwa next`.', '');
  if (p.commands.length) {
    L.push('Commands the pack itself runs (the whole list, so you can audit it):', '', '| Command | Why |', '| --- | --- |');
    for (const c of p.commands) L.push(`| \`${cell(c.run)}\` | ${cell(c.purpose ?? '')} |`);
    L.push('');
  }

  L.push('## Evidence', '');
  const ev = [];
  if (p.reportPath) ev.push(`- [Proof report](${repoBlob(p.reportPath)}) (committed, schema \`rewrite-anything/proof-report@0\`; check it with \`rwa report validate\`).`);
  if (p.boardPath) ev.push(`- [Board](${repoBlob(p.boardPath)}) (the report as one page).`);
  if (p.run) {
    ev.push(`- [Proof run](${p.run.url}) (${esc(p.run.workflow ?? 'workflow')}), recorded in the [proof ledger](${model.repo}/tree/proofs/${p.run.key}) as \`${p.run.key}\`.`);
    ev.push(`- Judge commit [\`${p.run.judge.slice(0, 10)}\`](${model.repo}/commit/${p.run.judge}); report sha256 \`${p.run.sha256.slice(0, 16)}...\`.`);
  } else ev.push('- No ledger entry: nothing has been proved by this project\'s workflow for this pack.');
  L.push(ev.join('\n'), '');
  if (p.run?.provenance === 'attested') {
    L.push('Check it yourself (needs the GitHub CLI):', '', '```sh', `curl -fsSLO https://raw.githubusercontent.com/farisbasha/rewrite-anything/proofs/${p.run.key}/report.json`, `sha256sum report.json   # ${p.run.sha256}`, 'gh attestation verify report.json --repo farisbasha/rewrite-anything', '```', '');
  } else if (p.run) {
    L.push('This ledger entry is **migrated**: reproduced in CI, not yet attested, so there is no attestation to verify. The [evidence page](' + b + '/evidence/) explains the difference.', '');
  }

  L.push('## Tested on', '');
  L.push(`- ${esc(p.from)}: ${p.tested.from.map(esc).join(', ')}`, `- ${esc(p.to)}: ${p.tested.to.map(esc).join(', ')}`);
  if (p.run?.stack?.length) L.push(`- Versions the proof run used: ${p.run.stack.map((s) => `${esc(s.id)} ${esc(s.version)}`).join(', ')}`);
  if (p.examples?.source) L.push(`- Sample application: ${sourceLink(p.examples.source)} (${esc(p.examples.licence ?? 'licence not stated')}).`);
  L.push('');
  L.push(`Missing something? [Improve this pack](${model.repo}/blob/main/docs/packs/WRITING-A-PACK.md) or [open an issue](${model.repo}/issues/new?template=request_migration.yml).`, '');
  return L.join('\n');
}

const pct = (n, d) => (d ? `${n} of ${d}` : 'n/a');

export function evidencePage(model) {
  const b = model.base;
  const t = model.trust;
  const s = t.selftest.summary;
  const L = [];
  L.push('---', 'title: Evidence', 'description: "Every claim on this site traced to a file you can check: the proof ledger and how to verify it, how the judge is tested, agent evals including the ones that showed no effect, and the gates that said no."', 'slug: evidence', 'sidebar:', '  order: 2', '---', '');
  L.push('Everything here is read from committed files and the proof ledger when the site is built. Nothing is typed by hand, and the unflattering results are included.', '');

  L.push('## Verify a result yourself', '');
  L.push('A pack is **verified** only when this project\'s own workflow proved it. The workflow writes one entry per run to the `proofs` branch and attests the report with GitHub, so you do not have to trust this page.', '');
  L.push('```sh', 'git clone https://github.com/farisbasha/rewrite-anything && cd rewrite-anything && npm ci && npm run build', 'node dist/src/cli.js ledger pull               # copy the proofs branch into ./proofs', 'node dist/src/cli.js ledger verify --attest    # hashes, and gh attestation verify on every attested report', 'node dist/src/cli.js pack check --all          # every status, computed from the ledger', '```', '');
  L.push('To check one report by hand, use the commands on that migration\'s page (curl the report, compare the sha256, `gh attestation verify`). Entries marked **migrated** were seeded from fields the packs used to carry: they count as reproduced in CI but are not attested. Details: [the proof ledger](' + model.repo + '/blob/main/docs/proof-ledger.md).', '');

  L.push('## The proof ledger', '');
  L.push(`${plural(model.entries.length, model.entries.length === 1 ? 'entry' : 'entries')}, newest first. A newer failing run demotes a pack; entries of kind \`fresh\` (monthly, newest stack versions) never decide a status.`, '');
  L.push('| Migration | Kind | Result | Date | Provenance | Run | Report sha256 |', '| --- | --- | --- | --- | --- | --- | --- |');
  const pack = new Map(model.packs.map((p) => [p.id, p]));
  for (const e of model.entries) {
    const p = pack.get(e.pack);
    L.push(`| ${p ? `[${cell(p.title)}](${b}/migrations/${e.pack}/)` : cell(e.pack)} | ${e.kind} | ${e.result}${e.counts ? '' : ' (does not count)'} | ${e.recorded} | ${e.provenance} | [${cell(e.run.id)}](${e.run.url}) | \`${e.sha256.slice(0, 12)}\` |`);
  }
  L.push('');

  L.push('## Is the judge any good? The self-test', '');
  L.push('`rwa selftest` plants known mistakes into recorded screenshots and counts how many the judge catches, then checks it stays quiet on things that should match.', '');
  L.push('| Measure | Result |', '| --- | --- |');
  L.push(`| Planted defects caught | **${pct(s.planted.caught, s.planted.trials)}** (${s.planted.catchRate}%), from ${s.planted.mutations} kinds of mistake |`);
  L.push(`| Planted defects missed | ${s.planted.missed}, every one listed below |`);
  L.push(`| Real defects from our own ports caught | ${pct(s.real.caught, s.real.defects)} |`);
  L.push(`| False alarms on identical screens | ${pct(s.clean.falseAlarms, s.clean.pairs)} |`);
  L.push(`| False alarms on harmless changes | ${pct(s.benign.falseAlarms, s.benign.trials)} |`);
  L.push('');
  L.push(`Missed on purpose-built tests (the judge does **not** see these): ${s.missedIds.map((i) => `\`${i}\``).join(', ')}.`, '');
  if (t.selftest.noiseFloor?.status === 'measured') L.push(`Noise floor: ${esc(t.selftest.noiseFloor.note)}`, '');
  L.push('Limits of the self-test:', '', bullets(t.selftest.limits), '');
  if (t.comparators.length) {
    L.push('Other comparators, tested the same way:', '', '| Comparator | Planted caught | False alarms on harmless changes | False alarms on identical input |', '| --- | --- | --- | --- |');
    for (const c of t.comparators) L.push(`| \`${c.comparator.id}\`: ${cell(c.comparator.description)} | ${pct(c.summary.caught, c.summary.plantedTrials)} | ${pct(c.summary.falseAlarms, c.summary.benignTrials)} | ${c.summary.cleanFalseAlarms} |`);
    L.push('');
  }

  L.push('## Do the agent instructions help? The evals', '');
  L.push('A real agent works on a pinned task in an isolated folder and scripts score the result. A claim needs at least five runs per arm and a difference with the same sign in every round. Where it does not hold, we say so.', '');
  L.push('| Suite | Arms (mean score) | Difference | Held in every round? | Reading |', '| --- | --- | --- | --- | --- |');
  for (const ev of t.evals) {
    const arms = ev.summary.map((a) => `${a.arm} ${a.score.mean}`).join(' / ');
    const c = ev.comparison;
    const reading = c.same_sign ? 'a measured effect, on one agent and model' : 'no effect shown: the difference changes sign between rounds';
    L.push(`| ${cell(ev.id.replace(/-eval$/, ''))} (${ev.runs_per_arm} runs per arm) | ${cell(arms)} | ${c.mean_diff > 0 ? '+' : ''}${c.mean_diff} | ${c.same_sign ? 'yes' : '**no**'} | ${reading} |`);
  }
  L.push('');
  for (const ev of t.evals) {
    L.push(`**${esc(ev.id.replace(/-eval$/, ''))}.** Agent: ${ev.agents.map((a) => `${esc(a.agent)} ${esc(a.version)}, ${esc(a.model)}`).join('; ')}. Limits: ${ev.limits.map(esc).join(' ')}`, '');
  }
  L.push('Only Claude Code has been run live. Codex and Cursor adapters exist but have not been run end to end; see [evals](' + model.repo + '/blob/main/docs/evals.md).', '');

  L.push('## Gates that said no', '');
  L.push('Pre-registered runs have a pass criterion written before the run. These did not meet it, and the affected pack stays out of the verified set.', '');
  if (model.noGo.length) {
    L.push('| Run | Verdict | Details |', '| --- | --- | --- |');
    for (const g of model.noGo) L.push(`| ${cell(g.title)} | ${cell(g.verdict)} | [README](${model.repo}/blob/main/${g.path}) |`);
    L.push('');
  } else L.push('No NO-GO verdict is committed.', '');
  if (model.notAdopted.length) {
    L.push('Measured and not adopted:', '', ...model.notAdopted.map((n) => `- [${esc(n.title)}](${model.repo}/blob/main/${n.path})`), '');
  }
  return L.join('\n');
}

const SURFACE = { ios: 'iOS', android: 'Android', web: 'Web', api: 'API' };
export const surfaceLabel = (s) => SURFACE[s] ?? s;
const runLink = (repo, id) => `[${id}](${repo}/actions/runs/${id})`;

/** "What's verified": one row per pack the ledger counts as verified, each declared surface with its own run, then the rest. */
export function verifiedPage(model) {
  const b = model.base;
  const repo = model.repo;
  const s = model.trust.selftest.summary;
  const verified = model.packs.filter((p) => p.status !== 'experimental');
  const others = model.packs.filter((p) => p.status === 'experimental');
  const L = [];
  L.push('---', 'title: "What\'s verified"', 'description: "Every migration the proof ledger counts as verified today: its surfaces, the run that proved each one, and how many planted defects its proof caught. Generated from the ledger, never typed."', 'slug: verified', 'sidebar:', '  order: 1', '---', '');
  L.push(`Generated from the [proof ledger](${repo}/blob/main/docs/proof-ledger.md) when this site was built, through the site's data layer (the same one that writes the posters' snapshot, which can lag the ledger by a day). Nothing on this page is typed by hand: a newer failing run removes a migration from the table below on the next build.`, '');
  if (!model.ledgerRead) {
    L.push('**This build did not read the proof ledger, so no migration is shown as verified.** Run `rwa ledger pull` before building the site.', '');
  }
  L.push('## The rule', '');
  L.push(`A migration is **verified** only when the newest proof of **every surface it declares** (iOS, Android, web pages, an HTTP API) passed, for **every application** it was proved on, in a run of this project's own workflow. One passing surface never covers for another. [The rules in plain words](${b}/proof-rules/) explain surfaces, application names and cancelled runs.`, '');
  L.push('## Verified today', '');
  L.push(`**${verified.length} of ${model.packs.length}** migrations: ${verified.filter((p) => p.mode === 'api').length} ${modeLabel('api')}, ${verified.filter((p) => p.mode !== 'api').length} ${modeLabel('app')}. The proof ledger holds ${plural(model.entries.length, model.entries.length === 1 ? 'entry' : 'entries')}.`, '');
  L.push('| Migration | Kind | Surfaces (each with the run that proved it) | Applications | Latest proof run | Planted defects caught |', '| --- | --- | --- | --- | --- | --- |');
  for (const p of verified) {
    const surf = p.declaredSurfaces.length ? p.declaredSurfaces : Object.keys(p.surfaces);
    const surfaces = surf
      .map((k) => {
        const x = p.surfaces[k];
        if (!x) return `${surfaceLabel(k)}: no deciding run`;
        const n = x.pass != null && x.total != null ? `${x.pass} of ${x.total}` : 'pass';
        return `${surfaceLabel(k)} ${n}, run ${runLink(repo, x.run)}`;
      })
      .join('<br>');
    const names = [...new Set(p.applications.map((a) => a.name))];
    const run = p.run ? `[${p.run.key.split('/')[1].slice(0, 10)}](${p.run.url})${p.run.provenance === 'attested' ? ', attested' : `, ${esc(p.run.provenance)}`}` : 'none';
    const planted = p.planted ? `[${p.planted.caught} of ${p.planted.total}](${repo}/blob/main/${p.planted.source})${p.planted.errors ? `, ${p.planted.errors} not judged (error)` : ''}${p.planted.notRun ? `, ${p.planted.notRun} not run yet` : ''}` : 'no scored list committed';
    const kind = surf.includes('web') && surf.includes('api') ? 'full stack (web and API)' : modeLabel(p.mode);
    L.push(`| [${cell(p.title)}](${b}/migrations/${p.id}/) | ${cell(kind)} | ${surfaces} | ${names.length || 1} | ${run} | ${planted} |`);
  }
  L.push('');
  L.push(`"Planted defects caught" counts mistakes put into that port on purpose, written down before the run, and how many the proof flagged: from the pack's \`DEFECTS.md\` (in \`proof/\` or its first application's folder), else the committed seeded-defect run of its API rig. Where no scored list is committed, the column says so instead of guessing.`, '');
  for (const x of model.proofPosters ?? []) {
    const p = verified.find((v) => v.id === x.pack);
    L.push('## Proved on a real application', '');
    L.push(`<img class="on-light" src="${b}/posters/proof-${x.id}.png" width="1280" height="640" alt="${esc(x.application)}, moved from ${esc(p.from)} to ${esc(p.to)}: a capture from the proof run, original on the left half and port on the right half, with that run's result from the proof ledger." loading="lazy"><img class="on-dark" src="${b}/posters/proof-${x.id}-dark.png" width="1280" height="640" alt="${esc(x.application)}, moved from ${esc(p.from)} to ${esc(p.to)}: a capture from the proof run, original on the left half and port on the right half, with that run's result from the proof ledger." loading="lazy">`, '');
    L.push(`A real application, not a drawing: the capture is from the proof run, and every number on the poster is read from that run's ledger entry by the poster build. [${esc(p.title)}](${b}/migrations/${p.id}/). ${esc(x.credit)}`, '');
  }
  L.push('## The judge on its own', '');
  L.push(`Separately from any one migration, \`rwa selftest\` plants known mistakes into recorded screenshots: the judge catches **${s.planted.caught} of ${s.planted.trials}** (${s.planted.catchRate}%), and raises ${s.benign.falseAlarms} false alarms in ${s.benign.trials} harmless changes. What it misses is listed on the [evidence page](${b}/evidence/).`, '');
  L.push('## Not verified yet', '');
  if (others.length) {
    L.push('These packs are **experimental**: structurally valid, but the ledger has no passing proof of every surface they declare. They are not in the npm package.', '');
    for (const p of others) L.push(`- [${esc(p.title)}](${b}/migrations/${p.id}/) (${esc(modeLabel(p.mode))}; declares ${p.declaredSurfaces.map(surfaceLabel).join(', ') || 'no surface'})`);
    L.push('');
  } else L.push('Every pack in the repository is verified.', '');
  L.push('## What a verified migration does not promise', '');
  L.push(bullets(['A proof covers what it compared: the listed screens, page states or requests, on the devices and versions it ran on. Each migration page lists what is not covered.', 'Most migrations are proved on one application. A different application can need more rules.', 'Verified is a status the ledger computes today, not a badge for life: the next failing run of a declared surface takes it away.']), '');
  return L.join('\n');
}

// Category labels come from src/core/packs/wanted.ts through the model, so they are typed once.
const PROOF_LABEL = { web: 'web', api: 'backend (API)', app: 'application (iOS, Android)', gap: 'no mode fits' };

/** One row per wanted pair for the "Wanted migrations" page (src/generated/wanted.json). Status is the computed one. */
export function wantedPageRows(model) {
  const b = model.base;
  const cats = model.wantedCategories ?? {};
  const order = Object.keys(cats);
  return [...model.wanted]
    .sort((x, y) => order.indexOf(x.category) - order.indexOf(y.category))
    .map((w) => ({
      id: w.id,
      from: w.from.name,
      to: w.to.name,
      category: w.category,
      categoryLabel: cats[w.category] ?? w.category,
      proof: w.proof,
      proofLabel: PROOF_LABEL[w.proof] ?? w.proof,
      gap: w.gap ?? null,
      note: w.note ?? null,
      difficulty: w.difficulty,
      difficultyWhy: w.difficulty_why,
      why: w.why,
      source: w.source ?? null,
      sample: w.sample ? { url: w.sample.url, licence: w.sample.licence, name: w.sample.url.replace(/^https:\/\/github\.com\//, '') } : null,
      needsStack: (w.needs_stack ?? []).map((s) => w[s].name),
      status: w.status,
      claimedBy: w.claim?.by ?? null,
      issue: w.issue ? `${model.repo}/issues/${w.issue}` : null,
      page: w.status === 'wanted' || w.status === 'claimed' ? null : `${b}/migrations/${w.id}/`,
      card: `${model.repo}/blob/main/${w.card}`,
    }));
}

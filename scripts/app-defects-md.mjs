#!/usr/bin/env node
// Writes <example>/DEFECTS.md for an app port from defects.json (what was planted, written before any run) and the artifact of the
// hosted run (`defects/defects.json` of scripts/android-defects.mjs, `runs/<screen>/0001/result.json` = the faithful port of the same run).
//   node scripts/app-defects-md.mjs examples/streakly-compose <artifact dir> --run <actions run url> --title "Streakly: React Native to Jetpack Compose" [--device "..."]
// A defect is judged only when the clean port passes its screen in the same run (a failing baseline cannot show a planted defect).
// The rule of the result column is the pre-registered one of android-defects.mjs: caught = the screen does not pass AND a reason names the
// planted element or a diff cluster overlaps the planted region. "Screen no longer passes" is shown next to it, because the reasons of
// ink and missing-element findings do not always carry a name.
import fs from 'node:fs';
import path from 'node:path';

const argv = process.argv.slice(2);
const opt = (n) => (argv.includes(`--${n}`) ? argv[argv.indexOf(`--${n}`) + 1] : undefined);
const [dir, art] = argv.filter((a, i) => !a.startsWith('--') && !argv[i - 1]?.startsWith('--')).map((p) => path.resolve(p));
const planted = JSON.parse(fs.readFileSync(path.join(dir, 'defects.json'), 'utf8')).defects;
const notesFile = path.join(dir, 'defects-notes.json');
const notes = fs.existsSync(notesFile) ? JSON.parse(fs.readFileSync(notesFile, 'utf8')) : {};
const scored = JSON.parse(fs.readFileSync(path.join(art, 'defects/defects.json'), 'utf8')).rows;
const base = (screen) => {
  const f = path.join(art, 'runs', screen, '0001/result.json');
  return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : null;
};
const cell = (s) => String(s ?? '').replace(/\|/g, '/').replace(/\n/g, ' ');
const rows = [];
let judged = 0;
let caught = 0;
let stops = 0;
for (const d of planted) {
  const r = scored.find((x) => x.id === d.id);
  const b = base(d.screen);
  const rec = (() => {
    const f = path.join(art, 'defects', d.id, 'result.json');
    return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : null;
  })();
  const ok = b?.status === 'pass';
  let result = r?.result ?? 'error';
  let verdict = rec?.status ?? 'no run';
  let why = r?.why ?? '';
  if (rec?.frames && rec.frames.missing) why += `${why ? '; ' : ''}${rec.frames.missing} element(s) of the original missing in the port`;
  if (!ok) {
    result = 'not judged';
    why = `the clean port does not pass ${d.screen} in this run (ink ${b?.pixel?.inkMatch ?? '?'}%), so a failure cannot be put on the defect. ${why}`;
  } else {
    judged++;
    if (result === 'caught') caught++;
    if (verdict !== 'pass') stops++;
  }
  if (notes[d.id]) why = `${notes[d.id]} (${why})`;
  rows.push(`| ${d.id} | ${cell(d.what)} | ${d.screen} | ${result} | ${verdict} | ${r?.ink ?? '-'} | ${cell(why)} |`);
}
const out = `# Planted defects: ${opt('title') ?? path.basename(dir)}

${planted.length} defects, written and committed before any run ([defects.json](defects.json), the edits in [defect-patches.json](defect-patches.json)).
Each one is planted alone in the port's source by \`build.sh\` with \`RWA_DEFECT=<id>\`, the port is built, and only the screen it touches is proved
against the original of the same run (\`scripts/android-defects.sh\` or \`scripts/ios-defects.sh\`, scored by \`scripts/android-defects.mjs\`). The
rule of the **Result** column was fixed before the run: *caught* = the screen does not pass and a reason names the planted element, or a diff
cluster overlaps the planted region; *other finding only* = the screen does not pass but the reasons do not point at the planted element or region
(ink and missing-element reasons often carry no name); *missed* = the screen still passes. No threshold, region or pattern was changed after a result.
A defect is judged only when the clean port passes the same screen in the same run (**not judged** otherwise).

| Id | Defect | Screen | Result | Screen verdict | Ink % | What the proof reported, or why it missed |
|---|---|---|---|---|---|---|
${rows.join('\n')}

**${caught} of ${judged} judged defects caught by the pre-registered rule; the planted screen no longer passes in ${stops} of ${judged}.** ${planted.length - judged} not judged.

How it ran: ${opt('run') ? `[hosted run](${opt('run')}), ` : ''}${opt('device') ?? ''}
`;
fs.writeFileSync(path.join(dir, 'DEFECTS.md'), out);
console.log(`${path.basename(dir)}: ${caught}/${judged} caught, ${stops}/${judged} stop passing, ${planted.length - judged} not judged`);

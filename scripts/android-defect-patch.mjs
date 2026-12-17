#!/usr/bin/env node
// Plants ONE planted defect of an app port into its source tree before a build, and puts the source back afterwards.
//   node scripts/android-defect-patch.mjs <patches.json> [<defect id>]   (run from the port's folder; paths in the table are relative to it)
// With no id (or an empty one) it only restores: every file it ever changed has a `<file>.rwa-orig` copy, which is moved back.
// A defect whose `old` text does not occur exactly once in its file is an error (exit 1), never a miss.
// patches.json: { "defects": [ { "id", "file", "old", "new" } ] } (the table android-defects.mjs scores is defects.json next to the config).
import fs from 'node:fs';
import path from 'node:path';

const [tableFile, id] = process.argv.slice(2);
const table = JSON.parse(fs.readFileSync(tableFile, 'utf8'));
for (const f of new Set(table.defects.map((d) => d.file))) {
  const bak = `${f}.rwa-orig`;
  if (fs.existsSync(bak)) fs.renameSync(bak, f);
}
if (!id) process.exit(0);
const d = table.defects.find((x) => x.id === id);
if (!d) { console.error(`no defect ${id} in ${tableFile}`); process.exit(1); }
const text = fs.readFileSync(d.file, 'utf8');
const n = text.split(d.old).length - 1;
if (n !== 1) { console.error(`${id}: the old text occurs ${n} times in ${d.file} (needs exactly 1)`); process.exit(1); }
fs.copyFileSync(d.file, `${d.file}.rwa-orig`);
fs.writeFileSync(d.file, text.replace(d.old, () => d.new));
console.error(`planted ${id} in ${path.basename(d.file)}`);

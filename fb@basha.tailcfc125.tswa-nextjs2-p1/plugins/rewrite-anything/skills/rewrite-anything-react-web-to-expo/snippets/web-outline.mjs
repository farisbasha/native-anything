#!/usr/bin/env node
// Reads a web capture (<state>.tree.json from `rwa web capture`) and prints what a port has to reproduce:
// one line per text or control with its frame, and a mark for the text structure (see mappings/text-structure.md):
//   RUN    one Text with nested Text spans (an inline run; its inline children are folded into it)
//   TEXT   a text of its own: a separate Text in the port
//   fold   an inline child already inside a RUN above (not a separate Text)
//   CTRL   a control (button, link, field): give it the same accessible name
// Rows that share a y are marked "row", items under each other at the same x "stack" (mappings/stacking.md).
// Usage: node web-outline.mjs web-ref/home.tree.json [more.tree.json ...]
import fs from 'node:fs';

const round = (n) => Math.round(n);
for (const file of process.argv.slice(2)) {
  const tree = JSON.parse(fs.readFileSync(file, 'utf8'));
  console.log(`== ${file} (${tree.viewport.w} x ${tree.viewport.h} dp)`);
  const rows = [];
  for (const it of tree.items) {
    if (it.visuallyHidden) {
      console.log(`  LABEL  "${it.text || it.name}"  (screen-reader only: accessibilityLabel, never a visible Text)`);
      continue;
    }
    const controls = ['button', 'link', 'textbox', 'checkbox', 'switch'];
    const isControl = it.interactive && controls.includes(it.role);
    const mark = isControl ? 'CTRL ' : it.inlineRun ? 'RUN  ' : it.spanOf ? 'fold ' : it.text ? 'TEXT ' : '';
    if (!mark) continue;
    const r = it.textRect ?? it.rect;
    const label = (isControl ? it.name || it.text : it.text).slice(0, 48);
    const style = it.style ? ` ${it.style.fontSize ?? ''}px w${it.style.fontWeight ?? ''} ${it.style.fg ?? ''}` : '';
    const spans =
      it.inlineRun && it.spans
        ? `\n         spans: ${it.spans.map((s) => `[${s.fontWeight >= 600 ? 'bold ' : ''}${s.fg ?? ''} "${s.text.trim().slice(0, 18)}"]`).join(' ')}`
        : '';
    console.log(`  ${mark} x${round(r.x)} y${round(r.y)} ${round(r.w)}x${round(r.h)}${style}  "${label}"${spans}`);
    if (!it.spanOf) rows.push({ id: it.id, x: r.x, y: r.y, h: r.h, label });
  }
  const arrangement = [];
  for (let i = 1; i < rows.length; i += 1) {
    const a = rows[i - 1];
    const b = rows[i];
    if (Math.abs(a.y + a.h / 2 - (b.y + b.h / 2)) < Math.min(a.h, b.h) / 2) arrangement.push(`row    "${a.label.slice(0, 20)}" | "${b.label.slice(0, 20)}"`);
    else if (Math.abs(a.x - b.x) < 4 && b.y > a.y) arrangement.push(`stack  "${a.label.slice(0, 20)}" over "${b.label.slice(0, 20)}"`);
  }
  if (arrangement.length) console.log(`  arrangement of neighbours:\n    ${arrangement.join('\n    ')}`);
}

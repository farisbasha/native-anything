import fs from 'node:fs';
import path from 'node:path';
import { VERSION } from '../cli-help.js';
import type { Values } from '../cli-options.js';
import { loadConfig } from '../core/config.js';
import { buildA11yBlock, formatA11y, readIosScreens } from '../modes/app/a11y/report.js';

/**
 * `rwa a11y [dir]`: accessibility comparison of recorded captures (a trust fixture or the run folder of a config).
 * `--report <file>` merges the result into a parity report as its optional `a11y` block; exit 2 when a screen fails.
 */
export function cmdA11y(values: Values, rest: string[]): number {
  let dir = rest[0];
  let ios = { statusBarPt: 62, homeIndicatorPt: 34, scale: 3 };
  if (!dir) {
    const cfg = loadConfig(values.config);
    dir = cfg.outDir;
    ios = { statusBarPt: cfg.statusBarPt, homeIndicatorPt: cfg.homeIndicatorPt, scale: cfg.scale };
  } else if (fs.existsSync(path.join(dir, 'fixture.json'))) {
    const m = JSON.parse(fs.readFileSync(path.join(dir, 'fixture.json'), 'utf8'));
    ios = { statusBarPt: m.statusBarPt, homeIndicatorPt: m.homeIndicatorPt, scale: m.scale };
  }
  const block = buildA11yBlock(readIosScreens(dir, ios));
  if (values.report) {
    const f = path.resolve(values.report);
    const report = JSON.parse(fs.readFileSync(f, 'utf8'));
    report.a11y = block;
    fs.writeFileSync(f, `${JSON.stringify(report, null, 2)}\n`);
  }
  if (values.out) {
    fs.mkdirSync(path.resolve(values.out), { recursive: true });
    fs.writeFileSync(
      path.join(values.out, 'a11y.json'),
      `${JSON.stringify({ tool: VERSION, ...block }, null, 2)}\n`,
    );
  }
  if (values.json) console.log(JSON.stringify(block, null, 2));
  else console.log(formatA11y(block));
  return block.summary.verdict === 'pass' ? 0 : 2;
}

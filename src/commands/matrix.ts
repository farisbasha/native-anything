import fs from 'node:fs';
import path from 'node:path';

import type { Values } from '../cli-options.js';
import { loadConfig } from '../core/config.js';
import { c, info, warn } from '../core/util/log.js';
import { variantCommands } from '../modes/app/drivers/android/appearance.js';
import { displayCalls, localeCalls } from '../modes/app/drivers/ios/appearance.js';
import { formatVariants, type VariantsBlock } from '../modes/app/matrix/report.js';
import {
  flatsAppearanceWarnings,
  matrixBlockFromDisk,
  runMatrix,
  variantsOf,
} from '../modes/app/matrix/run.js';

/**
 * `rwa matrix plan`                    list the variants and the exact device commands, change nothing
 * `rwa matrix run [screen...]`         one proof pass per variant (simulator or device), grouped report
 * `rwa matrix report`                  rebuild the grouped report from the runs on disk
 * Variants: `--variant id,id` (ids from `plan`) limits the run. Exit 0 all variants pass, 2 a difference.
 */
export async function cmdMatrix(values: Values, rest: string[]): Promise<number> {
  const [sub, ...args] = rest;
  const cfg = loadConfig(values.config);
  const only = values.variant ? values.variant.split(',').filter(Boolean) : undefined;
  for (const w of flatsAppearanceWarnings(cfg, variantsOf(cfg, only))) warn(w);
  if (sub === 'plan') {
    const vs = variantsOf(cfg, only);
    for (const v of vs) {
      info(
        `${c.bold(v.id)}  ${v.appearance}, text x${v.fontScale}, ${v.locale}${v.rtl ? ' (right-to-left)' : ''}`,
      );
      if (cfg.platform === 'android') {
        for (const cmd of variantCommands(v, [cfg.original.bundleId, cfg.native.bundleId]))
          info(c.dim(`  adb shell ${cmd}`));
      } else {
        for (const x of [...localeCalls('<udid>', v), ...displayCalls('<udid>', v).calls])
          info(c.dim(`  xcrun simctl ${x.args.join(' ')}`));
      }
    }
    info(
      `${vs.length} variant(s) x ${cfg.screens.length} screen(s) = ${vs.length * cfg.screens.length} captures of the port and of the original`,
    );
    if (values.json) console.log(JSON.stringify(vs, null, 2));
    return 0;
  }
  let block: VariantsBlock;
  if (sub === 'run') {
    block = await runMatrix(cfg, {
      screens: args,
      variants: only,
      build: !values['no-build'],
      refresh: values.refresh,
    });
  } else if (sub === 'report') {
    block = matrixBlockFromDisk(cfg, only);
  } else
    throw new Error(
      'usage: rwa matrix plan|run|report [--config f] [--variant id,id] (docs/appearance-matrix.md)',
    );
  if (values.report) {
    const f = path.resolve(values.report);
    const report = JSON.parse(fs.readFileSync(f, 'utf8'));
    report.variants = block;
    fs.writeFileSync(f, `${JSON.stringify(report, null, 2)}\n`);
  }
  if (values.out) {
    fs.mkdirSync(path.resolve(values.out), { recursive: true });
    fs.writeFileSync(path.join(values.out, 'variants.json'), `${JSON.stringify(block, null, 2)}\n`);
  }
  if (values.json) console.log(JSON.stringify(block, null, 2));
  else console.log(formatVariants(block));
  return block.summary.verdict === 'pass' ? 0 : 2;
}

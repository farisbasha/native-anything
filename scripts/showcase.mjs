// The committed showcase report of a pack against the proof ledger (scripts/check-proofs.mjs).
import fs from 'node:fs';
import path from 'node:path';

const SUMMARY_KEYS = ['total', 'pass', 'candidate', 'close', 'fail', 'verdict'];
export const shown = (summary) => SUMMARY_KEYS.map((k) => `${k} ${summary?.[k]}`).join(', ');
export const sameSummary = (a, b) => SUMMARY_KEYS.every((k) => a?.[k] === b?.[k]);

/**
 * The surface a committed report shows, read from the environment its run recorded: a simulator is ios, an emulator android, a
 * browser web, an API report api. Undefined when the report does not say (then it is compared with every surface, as before).
 */
export function reportSurface(report) {
  const t = report?.environment?.tools ?? {};
  if (t.ios) return 'ios';
  if (t.emulator) return 'android';
  if (t.chrome) return 'web';
  if (report?.mode === 'api') return 'api';
  return undefined;
}

/**
 * Why the committed showcase report contradicts the ledger, or '' when it does not (or there is no ledger entry). The report is
 * compared with the newest entry of the SAME surface it shows: a pack proven on iOS and Android has one entry stream per surface,
 * and a newer proof of the other surface says nothing about this report. `entries` are the deciding entries of one application,
 * newest first; \`surfaceOf\` is the ledger's `entrySurface`.
 */
export function showcaseMismatch(packDir, reportPath, entries, root, surfaceOf) {
  if (entries.length === 0 || !fs.existsSync(reportPath)) return '';
  let report;
  try {
    report = JSON.parse(fs.readFileSync(reportPath, 'utf8'));
  } catch {
    return '';
  }
  const surface = reportSurface(report);
  const same = surface ? entries.filter((e) => surfaceOf(e) === surface) : entries;
  const rel = path.relative(root, reportPath);
  if (same.length && sameSummary(report.summary, same[0].report?.summary)) return '';
  const readme = path.join(packDir, 'proof', 'README.md');
  const named = fs.existsSync(readme) ? /^Showcase run:\s*`?(\d+)`?/m.exec(fs.readFileSync(readme, 'utf8'))?.[1] : undefined;
  if (named) {
    const e = entries.find((x) => x.meta.run.id === named);
    if (!e) return `${rel} says it shows run ${named}, which is not a deciding ledger entry of this pack`;
    if (sameSummary(report.summary, e.report?.summary)) return '';
    return `${rel} (${shown(report.summary)}) does not match ledger run ${named} (${shown(e.report?.summary)})`;
  }
  // a report of a surface with no entry yet claims nothing the ledger can contradict
  if (same.length === 0) return '';
  const latest = same[0];
  if (sameSummary(report.summary, latest.report?.summary)) return '';
  return `${rel} shows ${shown(report.summary)} but the latest ${surface ? `${surface} ` : ''}ledger entry (run ${latest.meta.run.id}) shows ${shown(latest.report?.summary)}. Replace the report with that run's artifact, or add a line "Showcase run: <run id>" to proof/README.md naming the ledger run it shows`;
}

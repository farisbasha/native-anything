import path from 'node:path';

import { AdapterSession } from '../adapters/command.js';
import { validateDef } from '../adapters/schema.js';
import type { DetectReport, Stack, StackKind } from './types.js';

const KIND_ORDER: StackKind[] = ['mobile-app', 'web-app', 'backend', 'library', 'monorepo-part'];

/** A detector's raw stack (DetectorStack in the protocol schema) to a full Stack, or an error line. */
export function normaliseExternalStack(raw: unknown, name: string): Stack | string {
  const errs = validateDef(raw, 'DetectorStack');
  if (errs.length) return `detector ${name}: invalid stack: ${errs[0]}`;
  const s = raw as Partial<Stack> &
    Pick<Stack, 'dir' | 'language' | 'framework' | 'frameworkId' | 'kind' | 'confidence' | 'evidence'>;
  const dir = path.posix.normalize(s.dir);
  if (dir.startsWith('..') || path.posix.isAbsolute(dir))
    return `detector ${name}: dir "${s.dir}" is outside the folder`;
  return {
    detector: `external:${name}`,
    dir,
    language: s.language,
    framework: s.framework,
    frameworkId: s.frameworkId,
    ...(s.version ? { version: s.version } : {}),
    kind: s.kind,
    platforms: s.platforms ?? [],
    entrypoints: s.entrypoints ?? [],
    routes:
      s.routes && typeof s.routes.source === 'string'
        ? { ...s.routes, files: Array.isArray(s.routes.files) ? s.routes.files : [] }
        : { source: 'none', files: [] },
    commands: s.commands ?? {},
    ports: s.ports ?? [],
    ...(s.database ? { database: { ...s.database, engines: s.database.engines ?? [] } } : {}),
    auth: s.auth ?? [],
    ...(s.packageManager ? { packageManager: s.packageManager } : {}),
    features: s.features ?? [],
    confidence: s.confidence,
    evidence: s.evidence,
    also: [],
  };
}

/**
 * Folds the stacks of external detectors into a report: a stack for the same folder and framework replaces the
 * built-in one when it is at least as confident; anything else is added. Re-sorts.
 */
export function mergeExternal(report: DetectReport, name: string, stacks: Stack[]): DetectReport {
  const out = [...report.stacks];
  for (const s of stacks) {
    const i = out.findIndex((x) => x.dir === s.dir && x.frameworkId === s.frameworkId);
    if (i < 0) out.push(s);
    else if (s.confidence >= out[i].confidence)
      out[i] = { ...s, also: [...new Set([...out[i].also, out[i].detector])] };
  }
  out.sort(
    (a, b) =>
      KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind) ||
      b.confidence - a.confidence ||
      a.dir.localeCompare(b.dir) ||
      a.detector.localeCompare(b.detector),
  );
  return {
    ...report,
    stacks: out,
    notes: out.length ? report.notes.filter((n) => !n.startsWith('nothing recognised')) : report.notes,
    detectors: { ...report.detectors, external: [...report.detectors.external, name] },
  };
}

/**
 * Runs one command detector (`--detector "<command>"`, command-adapter protocol, kind `detector`) on `root` and
 * merges what it finds. Commands come only from the user's own command line, never from files in the scanned folder.
 */
export async function runExternalDetector(
  report: DetectReport,
  root: string,
  command: string,
  o: { cwd?: string; timeoutMs?: number; clientVersion?: string } = {},
): Promise<DetectReport> {
  const s = await AdapterSession.open({
    command,
    kind: 'detector',
    cwd: o.cwd ?? process.cwd(),
    timeoutMs: o.timeoutMs ?? 60_000,
    clientVersion: o.clientVersion,
  });
  try {
    const r = await s.call('detect', { root: path.resolve(root) });
    const errs = validateDef(r, 'DetectorDetectResult');
    if (errs.length) throw new Error(`detector "${command}": invalid result: ${errs[0]}`);
    const name = s.handshake.name;
    const stacks: Stack[] = [];
    const notes: string[] = [];
    for (const raw of (r as { stacks: unknown[] }).stacks) {
      const x = normaliseExternalStack(raw, name);
      if (typeof x === 'string') notes.push(x);
      else stacks.push(x);
    }
    const merged = mergeExternal(report, name, stacks);
    return { ...merged, notes: [...merged.notes, ...notes] };
  } finally {
    await s.close();
  }
}

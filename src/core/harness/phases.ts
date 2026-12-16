import fs from 'node:fs';
import path from 'node:path';
import { parse } from 'yaml';

export type PhaseId = 'discover' | 'plan' | 'scaffold' | 'port' | 'prove' | 'fix' | 'signoff';

export interface GateDef {
  id: string;
  title: string;
  check: string;
}

export interface PhaseDef {
  id: PhaseId;
  title: string;
  do: string;
  unit_loop?: boolean;
  artifact?: { name: string; path: string; schema: string };
  gates: GateDef[];
}

export interface PhaseTable {
  version: number;
  attempt_budget: number;
  claim_minutes: number;
  phases: PhaseDef[];
}

/** The installed package root (holds harness/, templates/, package.json). */
export function packageRoot(): string {
  let d = import.meta.dirname;
  for (;;) {
    if (fs.existsSync(path.join(d, 'harness', 'phases.yaml')) && fs.existsSync(path.join(d, 'package.json')))
      return d;
    const up = path.dirname(d);
    if (up === d)
      throw new Error('harness/phases.yaml not found next to the installed rewrite-anything package');
    d = up;
  }
}

let cached: PhaseTable | undefined;
/** harness/phases.yaml, parsed and checked once per process. */
export function loadPhases(file = path.join(packageRoot(), 'harness', 'phases.yaml')): PhaseTable {
  if (cached && file === path.join(packageRoot(), 'harness', 'phases.yaml')) return cached;
  const t = parse(fs.readFileSync(file, 'utf8')) as PhaseTable;
  const ids = t.phases.map((p) => p.id);
  const want: PhaseId[] = ['discover', 'plan', 'scaffold', 'port', 'prove', 'fix', 'signoff'];
  if (ids.join() !== want.join()) throw new Error(`${file}: phases must be ${want.join(', ')} in that order`);
  const gates = t.phases.flatMap((p) => p.gates.map((g) => g.id));
  if (new Set(gates).size !== gates.length) throw new Error(`${file}: a gate id is used twice`);
  cached = t;
  return t;
}

export const phase = (t: PhaseTable, id: PhaseId): PhaseDef => t.phases.find((p) => p.id === id) as PhaseDef;

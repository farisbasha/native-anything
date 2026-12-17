import fs from 'node:fs';
import path from 'node:path';
import type { Judged, ProofRunner } from './runner.js';
import { type Group, q, runGroups, sh } from './sh.js';

interface ProofJson {
  id: string;
  pack: string;
  config: string;
  portDir: string;
  newImage?: string;
}

/** The API proof folder of a pack: examples/<name>/proof.json whose `pack` is the id. */
export function findApiProof(root: string, pack: string): { dir: string; proof: ProofJson } | undefined {
  const ex = path.join(root, 'examples');
  for (const d of fs.existsSync(ex) ? fs.readdirSync(ex).sort() : []) {
    const f = path.join(ex, d, 'proof.json');
    if (!fs.existsSync(f)) continue;
    const proof = JSON.parse(fs.readFileSync(f, 'utf8')) as ProofJson;
    if (proof.pack === pack) return { dir: path.join(ex, d), proof };
  }
  return undefined;
}

/**
 * Runs `rwa prove api` against a rebuilt port image. The original stays up between mutants; only the port image is rebuilt
 * under the rig's own tag and its container recreated (`RIG_FULL_RESET`), so every mutant meets the same original.
 */
export class ApiRunner implements ProofRunner {
  family = 'api' as const;
  proof: string;
  portDir: string;
  private rig: string;
  private cfg: string;
  private env: Record<string, string>;
  private cli: string;
  private log: string;
  /** Image tags that existed before this run: left alone at the end. */
  private before = new Set<string>();

  constructor(
    root: string,
    private found: { dir: string; proof: ProofJson },
    private work: string,
    public proofArgs: string[],
  ) {
    this.proof = path.relative(root, found.dir);
    this.portDir = path.join(found.dir, found.proof.portDir);
    this.rig = path.join(found.dir, 'rig', 'rig.sh');
    this.cfg = path.join(found.dir, found.proof.config);
    this.cli = path.join(root, 'dist', 'src', 'cli.js');
    this.log = path.join(work, 'log.txt');
    this.env = { PAIR_DIR: found.dir, RIG_DIR: path.join(work, 'rig') };
  }

  private run(cmd: string, heavy = true) {
    return sh(cmd, { env: this.env, log: this.log, heavy });
  }

  private images(): string[] {
    const old = /^OLD_IMAGE=(\S+)/m.exec(fs.readFileSync(this.rig, 'utf8'))?.[1];
    return [old, this.found.proof.newImage].filter((x): x is string => !!x && /^[\w.-]+$/.test(x));
  }

  prepare(): void {
    fs.mkdirSync(this.work, { recursive: true });
    for (const i of this.images())
      if (sh(`docker image inspect ${i} >/dev/null 2>&1`).code === 0) this.before.add(i);
    for (const step of ['fetch', 'build-old', 'build-new', 'up']) {
      // setup is cached layers, a clone and a few containers: light. The judged batches are what waits for a heavy slot.
      const r = this.run(`${q(this.rig)} ${step}`, false);
      if (r.code !== 0) throw new Error(`rig ${step} failed:\n${r.tail}`);
    }
  }

  judge(dir: string, label: string): Judged {
    return this.judgeBatch([{ dir, label }])[0];
  }

  judgeBatch(items: { dir: string; label: string }[]): Judged[] {
    const args = this.proofArgs.map(q).join(' ');
    const groups: Group[] = items.map(({ dir, label }) => {
      const out = path.join(this.work, 'runs', label);
      fs.rmSync(out, { recursive: true, force: true });
      fs.mkdirSync(out, { recursive: true });
      // the baseline is the committed port folder itself: its image was built by prepare()
      const rebuild = path.resolve(dir) !== path.resolve(this.portDir);
      return {
        id: label,
        steps: [
          ...(rebuild ? [{ name: 'build', cmd: `${q(this.rig)} build-new ${q(dir)}` }] : []),
          { name: 'start', cmd: `RIG_FULL_RESET=1 ${q(this.rig)} reset new` },
          // 0 = every item matches, 2 = differences (a result), 1 = it could not run
          {
            name: 'prove',
            cmd: `node ${q(this.cli)} prove api --config ${q(this.cfg)} --out ${q(out)} ${args}`,
            ok: [0, 2],
          },
          { name: 'logs', cmd: `${q(this.rig)} logs ${q(out)}`, ok: 'any' },
        ],
      };
    });
    const { results, seconds } = runGroups(groups, {
      dir: path.join(this.work, 'steps'),
      env: this.env,
      log: this.log,
    });
    const each = Math.round(seconds / items.length);
    return items.map(({ label }) => this.collect(label, results[label], each));
  }

  private collect(
    label: string,
    r: { failed?: { name: string; code: number; tail: string }; codes: Record<string, number> },
    secs: number,
  ): Judged {
    const err = (note: string): Judged => ({
      verdict: 'error',
      summary: note,
      firedBy: [],
      failing: 0,
      firstFailing: [],
      note,
      seconds: secs,
    });
    const out = path.join(this.work, 'runs', label);
    if (r.failed?.name === 'build') return err(`the port does not build: ${r.failed.tail}`);
    if (r.failed?.name === 'start') return err(`the port does not start: ${r.failed.tail}`);
    if (r.failed) return err(`the proof could not run: ${r.failed.tail}`);
    const p = { code: r.codes.prove };
    const report = JSON.parse(fs.readFileSync(path.join(out, 'proof-report.v0.json'), 'utf8')) as {
      summary: { total: number; pass: number; verdict: string };
      results: { id: string; status: string }[];
    };
    const findingsFile = path.join(out, 'findings.json');
    const findings = fs.existsSync(findingsFile)
      ? (
          JSON.parse(fs.readFileSync(findingsFile, 'utf8')).findings as {
            area: string;
            category: string;
            severity: string;
            step?: string;
            id: string;
            waiver?: string;
            noise?: boolean;
            cascade?: boolean;
          }[]
        )
          // the findings that count against the verdict (the same rule as `rwa prove api`), not waived, noise or cascades
          .filter((f) => !f.waiver && !f.noise && !f.cascade)
      : [];
    const fired = [...new Set(findings.map((f) => `${f.area}:${f.category}`))].sort();
    const failing = report.results.filter((x) => x.status !== 'pass');
    return {
      verdict: p.code === 0 && report.summary.verdict === 'pass' ? 'pass' : 'fail',
      summary: `${report.summary.pass}/${report.summary.total} items pass, ${findings.length} counted finding(s)`,
      firedBy: fired,
      failing: failing.length,
      firstFailing: failing.slice(0, 5).map((x) => x.id),
      seconds: secs,
    };
  }

  /** Stops the rig and removes the images this run created (never an image that was there before, never anything else). */
  teardown(): void {
    this.run(`${q(this.rig)} down`, false);
    const mine = this.images().filter((i) => !this.before.has(i));
    if (mine.length) sh(`docker rmi -f ${mine.join(' ')} >/dev/null 2>&1 || true`, { env: this.env });
  }
}

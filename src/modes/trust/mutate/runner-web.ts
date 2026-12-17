import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { Judged, ProofRunner } from './runner.js';
import { type Group, q, runGroups, sh } from './sh.js';

interface WebProofJson {
  id: string;
  pack: string;
  flow: string;
  devices: string[];
  portDir: string;
  buildOriginal: string;
  mockApi?: { script: string; port: number };
}

/** The web proof folder of a pack: packs/<pack>/examples/<name>/web-proof.json. */
export function findWebProof(root: string, pack: string): { dir: string; proof: WebProofJson } | undefined {
  const ex = path.join(root, 'packs', pack, 'examples');
  for (const d of fs.existsSync(ex) ? fs.readdirSync(ex).sort() : []) {
    const f = path.join(ex, d, 'web-proof.json');
    if (fs.existsSync(f))
      return { dir: path.join(ex, d), proof: JSON.parse(fs.readFileSync(f, 'utf8')) as WebProofJson };
  }
  return undefined;
}

const sha = (f: string) => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');

/**
 * Runs the web proof of a pack (the same scripts as the hosted workflow: capture.sh and compare.sh, both comparators, noise
 * budget from the original) against a rebuilt port. The original is built and captured once.
 */
export class WebRunner implements ProofRunner {
  family = 'web' as const;
  proof: string;
  portDir: string;
  proofArgs: string[] = [];
  private env: Record<string, string>;
  private log: string;
  private deps: string;
  private origCaptures: string;
  private tools: string[] = [];

  constructor(
    private root: string,
    private found: { dir: string; proof: WebProofJson },
    private work: string,
  ) {
    this.proof = path.relative(root, found.dir);
    this.portDir = path.join(found.dir, found.proof.portDir);
    this.log = path.join(work, 'log.txt');
    this.deps = path.join(work, 'deps');
    this.origCaptures = path.join(work, 'original-captures');
    this.env = {
      RWA: path.join(root, 'dist', 'src', 'cli.js'),
      VITE_API_HOST: process.env.WEB_PROOF_API ?? `http://127.0.0.1:${found.proof.mockApi?.port ?? 18095}`,
    };
  }

  private run(cmd: string, o: { cwd?: string } = {}) {
    return sh(cmd, { env: this.env, log: this.log, heavy: true, cwd: o.cwd });
  }

  prepare(): void {
    fs.mkdirSync(this.work, { recursive: true });
    const origDist = path.join(this.work, 'original-dist');
    const b = this.run(`bash ${q(path.join(this.found.dir, this.found.proof.buildOriginal))} ${q(origDist)}`);
    if (b.code !== 0) throw new Error(`building the original failed:\n${b.tail}`);
    // dependencies once: every mutant links to them
    fs.rmSync(this.deps, { recursive: true, force: true });
    fs.mkdirSync(this.deps, { recursive: true });
    for (const f of ['package.json', 'package-lock.json'])
      fs.copyFileSync(path.join(this.portDir, f), path.join(this.deps, f));
    const i = this.run('npm ci --silent --ignore-scripts --no-audit --no-fund', { cwd: this.deps });
    if (i.code !== 0) throw new Error(`installing the port's dependencies failed:\n${i.tail}`);
    const c = this.run(
      `bash ${q(path.join(this.root, 'scripts/web-proof/capture.sh'))} ${q(this.found.dir)} ${q(origDist)} original ${q(this.origCaptures)}`,
    );
    if (c.code !== 0) throw new Error(`capturing the original failed:\n${c.tail}`);
    const v = (cmd: string) => sh(cmd, { env: this.env }).tail.split('\n')[0];
    this.tools = [
      '--tool',
      `node=${process.version}`,
      '--tool',
      `chrome=${v(`${q(process.env.CHROME_BIN ?? 'google-chrome')} --version`)}`,
    ];
  }

  judge(dir: string, label: string): Judged {
    return this.judgeBatch([{ dir, label }])[0];
  }

  judgeBatch(items: { dir: string; label: string }[]): Judged[] {
    const srcs = new Map<string, string>();
    const groups: Group[] = items.map(({ dir, label }) => {
      const base = path.join(this.work, 'runs', label);
      fs.rmSync(base, { recursive: true, force: true });
      let src = dir;
      if (path.resolve(dir) === path.resolve(this.portDir)) {
        src = path.join(base, 'src');
        fs.cpSync(dir, src, {
          recursive: true,
          filter: (s) => !['node_modules', 'dist'].includes(path.basename(s)),
        });
      }
      fs.rmSync(path.join(src, 'node_modules'), { recursive: true, force: true });
      fs.symlinkSync(path.join(this.deps, 'node_modules'), path.join(src, 'node_modules'));
      srcs.set(label, src);
      const caps = path.join(base, 'captures');
      const out = path.join(base, 'out');
      return {
        id: label,
        steps: [
          { name: 'build', cmd: `cd ${q(src)} && npm run build --silent` },
          {
            name: 'capture',
            cmd: `bash ${q(path.join(this.root, 'scripts/web-proof/capture.sh'))} ${q(this.found.dir)} ${q(path.join(src, 'dist'))} port ${q(caps)}`,
          },
          {
            name: 'compare',
            cmd: `bash ${q(path.join(this.root, 'scripts/web-proof/compare.sh'))} ${q(this.found.dir)} ${q(this.origCaptures)} ${q(caps)} ${q(out)} ${this.tools.map(q).join(' ')}`,
          },
        ],
      };
    });
    const { results, seconds } = runGroups(groups, {
      dir: path.join(this.work, 'steps'),
      env: this.env,
      log: this.log,
    });
    const each = Math.round(seconds / items.length);
    return items.map(({ label }) => this.collect(label, srcs.get(label) as string, results[label], each));
  }

  private collect(
    label: string,
    src: string,
    r: { failed?: { name: string; code: number; tail: string } },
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
    const base = path.join(this.work, 'runs', label);
    const caps = path.join(base, 'captures');
    const out = path.join(base, 'out');
    if (r.failed?.name === 'build') return err(`the port does not build: ${r.failed.tail}`);
    if (r.failed) return err(`the ${r.failed.name} failed: ${r.failed.tail}`);
    const report = JSON.parse(fs.readFileSync(path.join(out, 'proof-report.v0.json'), 'utf8')) as {
      summary: { total: number; pass: number; verdict: string };
      results: { id: string; status: string }[];
    };
    const fired = new Set<string>();
    const hashes: Record<string, string> = {};
    for (const device of this.found.proof.devices) {
      const read = (f: string) => {
        const p = path.join(out, device, f);
        return fs.existsSync(p)
          ? (JSON.parse(fs.readFileSync(p, 'utf8')).states as Record<string, { verdict: string }>)
          : {};
      };
      if (Object.values(read('structural.json')).some((s) => s.verdict === 'fail')) fired.add('structure');
      if (Object.values(read('pixel.json')).some((s) => s.verdict === 'fail')) fired.add('replica-strict');
      const dirA = path.join(caps, device, 'port-a');
      for (const f of fs.existsSync(dirA)
        ? fs
            .readdirSync(dirA)
            .filter((x) => x.endsWith('.png'))
            .sort()
        : [])
        hashes[`${f.replace(/\.png$/, '')}@${device}`] = sha(path.join(dirA, f));
    }
    const failing = report.results.filter((x) => x.status !== 'pass');
    // keep the disk small on a shared machine: the captures are only needed for the hashes
    fs.rmSync(caps, { recursive: true, force: true });
    fs.rmSync(path.join(src, 'dist'), { recursive: true, force: true });
    return {
      verdict: report.summary.verdict === 'pass' ? 'pass' : 'fail',
      summary: `${report.summary.pass}/${report.summary.total} states pass both checks`,
      firedBy: [...fired].sort(),
      failing: failing.length,
      firstFailing: failing.slice(0, 5).map((x) => x.id),
      seconds: secs,
      captureHashes: hashes,
    };
  }

  teardown(): void {
    // only this run's own work folder
    fs.rmSync(path.join(this.work, 'original-dist.src'), { recursive: true, force: true });
  }
}

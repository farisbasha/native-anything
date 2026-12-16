import crypto from 'node:crypto';

/** Deterministic random numbers from a text seed (sha256 -> mulberry32). Same seed, same sequence, everywhere. */
export class Rng {
  private s: number;
  constructor(seed: string) {
    this.s = crypto.createHash('sha256').update(seed).digest().readUInt32LE(0);
  }
  /** Float in [0, 1). */
  next(): number {
    this.s = (this.s + 0x6d2b79f5) >>> 0;
    let t = this.s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  int(min: number, max: number): number {
    return min + Math.floor(this.next() * (max - min + 1));
  }
  pick<T>(xs: readonly T[]): T {
    return xs[this.int(0, xs.length - 1)];
  }
  chance(p: number): boolean {
    return this.next() < p;
  }
  /** Picks `n` distinct items. */
  sample<T>(xs: readonly T[], n: number): T[] {
    const a = [...xs];
    const out: T[] = [];
    while (out.length < n && a.length) out.push(a.splice(this.int(0, a.length - 1), 1)[0]);
    return out;
  }
}

/** Seed commitment: publish this before a round, reveal the seed after it, anyone can check. */
export const commitmentOf = (seed: string): string =>
  crypto.createHash('sha256').update(`rwa-bench-seed:${seed}`).digest('hex');

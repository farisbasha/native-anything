import fs from 'node:fs';
import path from 'node:path';
import type { RwaConfig, ScreenConfig } from './config.js';
import type { Status } from './scoring.js';
import type { FrameResult, PixelResult } from './types.js';

// Run records: what one proof run writes to `<outDir>/runs/<screen>/<nnnn>/result.json`.

export interface ReferenceMeta {
  screen: string;
  route: string;
  capturedAt: string;
  /** Local date (YYYY-MM-DD): references with dates on screen go stale at midnight. */
  day: string;
  hasHierarchy: boolean;
  /** Blank frames thrown away and retaken while capturing the original (absent when none). */
  captureRetakes?: number;
  /** Android: the screen was opened a second time because another app was in front after the first launch. */
  reopened?: true;
  /** Android: the package that was still in front instead of the original when the frame was taken (never cached). */
  notInFront?: string;
}

export interface Offset {
  cluster: { x: number; y: number; w: number; h: number; pixels: number };
  dx: number;
  dy: number;
  improvement: number;
}

export interface RunRecord {
  screen: string;
  route: string;
  iteration: number;
  at: string;
  status: Status;
  reasons: string[];
  pixel: PixelResult;
  frames: Omit<FrameResult, 'rows' | 'extra'> | null;
  offsets: Offset[];
  timings: Record<string, number>;
  referenceDay: string;
  /** Blank frames retaken per side (absent when none). A retake is only ever for a one-colour frame. */
  captureRetakes?: { original: number; native: number };
  /** Android: sides whose screen was opened a second time because another app was in front (absent when none). */
  reopened?: ('original' | 'native')[];
  note?: string;
}

export const refDir = (cfg: RwaConfig, s: ScreenConfig) => path.join(cfg.outDir, 'ref', s.name);
export const runsDir = (cfg: RwaConfig, s: ScreenConfig) => path.join(cfg.outDir, 'runs', s.name);

/** Latest run per screen plus first run (for the red-to-green board). */
export function loadRuns(cfg: RwaConfig): Map<string, RunRecord[]> {
  const out = new Map<string, RunRecord[]>();
  for (const screen of cfg.screens) {
    const dir = runsDir(cfg, screen);
    if (!fs.existsSync(dir)) {
      out.set(screen.name, []);
      continue;
    }
    const runs = fs
      .readdirSync(dir)
      .filter((d) => fs.existsSync(path.join(dir, d, 'result.json')))
      .sort()
      .map((d) => JSON.parse(fs.readFileSync(path.join(dir, d, 'result.json'), 'utf8')) as RunRecord);
    out.set(screen.name, runs);
  }
  return out;
}

export function runDir(cfg: RwaConfig, screen: string, iteration: number): string {
  return path.join(cfg.outDir, 'runs', screen, String(iteration).padStart(4, '0'));
}

import crypto from 'node:crypto';

import { PNG } from 'pngjs';

import { sleep } from '../../../../core/util/exec.js';
import type { UiNode } from './uidump.js';

/**
 * A focused EditText's cursor blinks (AOSP `Editor`: visible while `(uptime - showCursor) % 1000 < 500`, redrawn every
 * 500 ms) and Android has no setting that stops it. A capture taken at a random phase makes any screen with a focused
 * field a coin toss on each side. The capture therefore waits, on both sides alike, until the cursor is in its visible
 * phase: it retakes the frame up to `CURSOR_RETAKES` times and keeps the frame in which the focused field shows the
 * most ink. The cursor is then compared like any other pixel. When a side's field never changes over the retakes (no
 * cursor, or one that never blinks), that side's frame is kept as it is, so a cursor on one side only is a finding.
 */
export const CURSOR_RETAKES = 6;
export const CURSOR_GAP_MS = 150;

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** 'none': no focused editable field; 'visible': both phases seen, the visible one kept; 'steady': the field never changed. */
export type CursorPhase = 'none' | 'visible' | 'steady';

/** The focused editable field of a uiautomator dump (an EditText or a subclass, as uiautomator reports its class). */
export function focusedEditable(nodes: UiNode[]): Box | null {
  const n = nodes.find((m) => m.focused && /EditText$/.test(m.cls) && m.w > 0 && m.h > 0);
  return n ? { x: n.x, y: n.y, w: n.w, h: n.h } : null;
}

function clip(img: PNG, b: Box): Box {
  const x = Math.max(0, b.x);
  const y = Math.max(0, b.y);
  return {
    x,
    y,
    w: Math.max(0, Math.min(img.width, b.x + b.w) - x),
    h: Math.max(0, Math.min(img.height, b.y + b.h) - y),
  };
}

/** Hash of the field's pixels: two frames with the same hash show the field in the same state. */
export function regionHash(img: PNG, box: Box): string {
  const b = clip(img, box);
  const h = crypto.createHash('sha1');
  for (let y = b.y; y < b.y + b.h; y++) {
    const i = (y * img.width + b.x) * 4;
    h.update(img.data.subarray(i, i + b.w * 4));
  }
  return h.digest('hex');
}

/** Pixels of the field that differ from its most common colour (summed channel difference above 48). */
export function regionInk(img: PNG, box: Box): number {
  const b = clip(img, box);
  const counts = new Map<number, number>();
  for (let y = b.y; y < b.y + b.h; y++)
    for (let x = b.x; x < b.x + b.w; x++) {
      const i = (y * img.width + x) * 4;
      const k = (img.data[i] << 16) | (img.data[i + 1] << 8) | img.data[i + 2];
      counts.set(k, (counts.get(k) ?? 0) + 1);
    }
  let bg = 0;
  let best = -1;
  for (const [k, c] of counts)
    if (c > best) {
      best = c;
      bg = k;
    }
  const [br, bgG, bb] = [(bg >> 16) & 255, (bg >> 8) & 255, bg & 255];
  let ink = 0;
  for (let y = b.y; y < b.y + b.h; y++)
    for (let x = b.x; x < b.x + b.w; x++) {
      const i = (y * img.width + x) * 4;
      if (Math.abs(img.data[i] - br) + Math.abs(img.data[i + 1] - bgG) + Math.abs(img.data[i + 2] - bb) > 48)
        ink++;
    }
  return ink;
}

export interface CursorFrame {
  png: Buffer;
  phase: Exclude<CursorPhase, 'none'>;
  /** Frames looked at, the first one included. */
  frames: number;
}

/**
 * From `first` on, retakes until the field has shown two states (the cursor's two phases), then returns the frame whose
 * field has the most ink: the visible phase. After `retakes` retakes with one state only, returns `first` ('steady').
 */
export async function cursorVisibleFrame(
  take: () => Promise<Buffer>,
  first: Buffer,
  box: Box,
  o: { retakes?: number; gapMs?: number; wait?: (ms: number) => Promise<void> } = {},
): Promise<CursorFrame> {
  const retakes = o.retakes ?? CURSOR_RETAKES;
  const wait = o.wait ?? sleep;
  const seen = new Map<string, { png: Buffer; ink: number }>();
  const add = (png: Buffer) => {
    const img = PNG.sync.read(png);
    const h = regionHash(img, box);
    if (!seen.has(h)) seen.set(h, { png, ink: regionInk(img, box) });
  };
  add(first);
  let frames = 1;
  while (seen.size < 2 && frames <= retakes) {
    await wait(o.gapMs ?? CURSOR_GAP_MS);
    add(await take());
    frames++;
  }
  if (seen.size < 2) return { png: first, phase: 'steady', frames };
  let pick = { png: first, ink: -1 };
  for (const v of seen.values()) if (v.ink > pick.ink) pick = v;
  return { png: pick.png, phase: 'visible', frames };
}

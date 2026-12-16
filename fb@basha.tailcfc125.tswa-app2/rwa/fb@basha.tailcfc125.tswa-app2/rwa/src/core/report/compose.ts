import { PNG } from 'pngjs';

import type { Status } from '../scoring.js';
import { blit, createImage, fillRect, readPng, resize, strokeRect } from '../util/png.js';
import { drawText, textWidth } from './font.js';

export const STATUS_RGB: Record<Status, [number, number, number]> = {
  pass: [34, 160, 90],
  candidate: [214, 150, 20],
  close: [214, 150, 20],
  fail: [220, 60, 60],
};

/** The native screenshot with counted diff pixels painted red (thickened so they survive downscaling). */
export function diffOverlay(nativeFile: string, diffFile: string, grow = 1): PNG {
  const n = readPng(nativeFile);
  const d = readPng(diffFile);
  const out = new PNG({ width: n.width, height: n.height });
  n.data.copy(out.data);
  const { width: w, height: h } = n;
  const red = new Uint8Array(w * h);
  for (let p = 0; p < w * h; p++) {
    const i = p * 4;
    if (d.data[i] === 255 && d.data[i + 1] === 0 && d.data[i + 2] === 0) red[p] = 1;
  }
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (!red[y * w + x]) continue;
      for (let dy = -grow; dy <= grow; dy++) {
        for (let dx = -grow; dx <= grow; dx++) {
          const xx = x + dx;
          const yy = y + dy;
          if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue;
          const o = (yy * w + xx) * 4;
          out.data[o] = 235;
          out.data[o + 1] = 30;
          out.data[o + 2] = 30;
        }
      }
    }
  }
  return out;
}

export interface PanelInput {
  name: string;
  status: Status;
  ink: number;
  iteration: number;
  image: PNG;
}

const INK: [number, number, number] = [24, 24, 32];
const MUTED: [number, number, number] = [110, 112, 122];

/** One GIF frame: a title row and one panel per screen (status bar colour + score + screenshot). */
export function boardFrame(title: string, panels: PanelInput[], panelW = 216): PNG {
  const gap = 18;
  const margin = 28;
  const head = 74;
  const band = 58;
  const imgH = Math.round((panels[0]?.image.height ?? 2556) * (panelW / (panels[0]?.image.width ?? 1179)));
  const W = margin * 2 + panels.length * panelW + (panels.length - 1) * gap;
  const H = head + band + imgH + margin;
  const img = createImage(W, H, [250, 250, 252]);
  drawText(img, title, margin, 24, 3, INK);
  const passed = panels.filter((p) => p.status === 'pass').length;
  const right = `${passed}/${panels.length} AT PARITY`;
  drawText(
    img,
    right,
    W - margin - textWidth(right, 3),
    24,
    3,
    passed === panels.length ? STATUS_RGB.pass : MUTED,
  );
  panels.forEach((p, i) => {
    const x = margin + i * (panelW + gap);
    const y = head;
    const color = STATUS_RGB[p.status];
    fillRect(img, x, y, panelW, band - 8, color);
    drawText(img, p.name, x + 10, y + 8, 2, [255, 255, 255]);
    const score = `INK ${p.ink.toFixed(1)}%`;
    drawText(img, score, x + 10, y + 28, 2, [255, 255, 255]);
    const it = `#${p.iteration}`;
    drawText(img, it, x + panelW - 10 - textWidth(it, 2), y + 8, 2, [255, 255, 255]);
    const shot = resize(p.image, panelW);
    blit(img, shot, x, y + band);
    strokeRect(img, x - 3, y + band - 3, panelW + 6, shot.height + 6, 3, color);
  });
  return img;
}

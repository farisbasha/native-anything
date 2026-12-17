import fs from 'node:fs';
import { PNG } from 'pngjs';

export type Image = PNG;

export function readPng(file: string): PNG {
  return PNG.sync.read(fs.readFileSync(file));
}

export function writePng(file: string, img: PNG): void {
  fs.writeFileSync(file, PNG.sync.write(img));
}

export function createImage(
  width: number,
  height: number,
  rgb: [number, number, number] = [255, 255, 255],
): PNG {
  const img = new PNG({ width, height });
  for (let i = 0; i < width * height; i++) {
    img.data[i * 4] = rgb[0];
    img.data[i * 4 + 1] = rgb[1];
    img.data[i * 4 + 2] = rgb[2];
    img.data[i * 4 + 3] = 255;
  }
  return img;
}

/** Hex colour (#RRGGBB) to an RGB triple. */
export function hexToRgb(hex: string): [number, number, number] {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) throw new Error(`not a #RRGGBB colour: ${hex}`);
  const n = Number.parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function rgbToHex(r: number, g: number, b: number): string {
  return `#${[r, g, b]
    .map((v) => v.toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase()}`;
}

/** Box-filter downscale to `width` (keeps aspect ratio). */
export function resize(src: PNG, width: number): PNG {
  const scale = src.width / width;
  const height = Math.max(1, Math.round(src.height / scale));
  const out = new PNG({ width, height });
  for (let y = 0; y < height; y++) {
    const sy0 = Math.floor(y * scale);
    const sy1 = Math.max(sy0 + 1, Math.min(src.height, Math.floor((y + 1) * scale)));
    for (let x = 0; x < width; x++) {
      const sx0 = Math.floor(x * scale);
      const sx1 = Math.max(sx0 + 1, Math.min(src.width, Math.floor((x + 1) * scale)));
      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;
      let n = 0;
      for (let sy = sy0; sy < sy1; sy++) {
        for (let sx = sx0; sx < sx1; sx++) {
          const i = (sy * src.width + sx) * 4;
          r += src.data[i];
          g += src.data[i + 1];
          b += src.data[i + 2];
          a += src.data[i + 3];
          n++;
        }
      }
      const o = (y * width + x) * 4;
      out.data[o] = r / n;
      out.data[o + 1] = g / n;
      out.data[o + 2] = b / n;
      out.data[o + 3] = a / n;
    }
  }
  return out;
}

/** Copy `src` into `dst` at (dx, dy), clipped to `dst`. */
export function blit(dst: PNG, src: PNG, dx: number, dy: number): void {
  for (let y = 0; y < src.height; y++) {
    const ty = y + dy;
    if (ty < 0 || ty >= dst.height) continue;
    for (let x = 0; x < src.width; x++) {
      const tx = x + dx;
      if (tx < 0 || tx >= dst.width) continue;
      const i = (y * src.width + x) * 4;
      const o = (ty * dst.width + tx) * 4;
      const a = src.data[i + 3] / 255;
      dst.data[o] = src.data[i] * a + dst.data[o] * (1 - a);
      dst.data[o + 1] = src.data[i + 1] * a + dst.data[o + 1] * (1 - a);
      dst.data[o + 2] = src.data[i + 2] * a + dst.data[o + 2] * (1 - a);
      dst.data[o + 3] = 255;
    }
  }
}

export function fillRect(
  img: PNG,
  x: number,
  y: number,
  w: number,
  h: number,
  rgb: [number, number, number],
  alpha = 1,
): void {
  for (let yy = Math.max(0, y); yy < Math.min(img.height, y + h); yy++) {
    for (let xx = Math.max(0, x); xx < Math.min(img.width, x + w); xx++) {
      const o = (yy * img.width + xx) * 4;
      img.data[o] = rgb[0] * alpha + img.data[o] * (1 - alpha);
      img.data[o + 1] = rgb[1] * alpha + img.data[o + 1] * (1 - alpha);
      img.data[o + 2] = rgb[2] * alpha + img.data[o + 2] * (1 - alpha);
      img.data[o + 3] = 255;
    }
  }
}

export function strokeRect(
  img: PNG,
  x: number,
  y: number,
  w: number,
  h: number,
  t: number,
  rgb: [number, number, number],
): void {
  fillRect(img, x, y, w, t, rgb);
  fillRect(img, x, y + h - t, w, t, rgb);
  fillRect(img, x, y, t, h, rgb);
  fillRect(img, x + w - t, y, t, h, rgb);
}

/**
 * Standard deviation of luminance (0-1) over the middle of the frame. A near-uniform frame
 * (cold-launch black, splash colour) scores close to 0.
 */
export function lumaStdDev(img: PNG, topFraction = 0.08, bottomFraction = 0.8): number {
  const y0 = Math.floor(img.height * topFraction);
  const y1 = Math.floor(img.height * bottomFraction);
  let n = 0;
  let sum = 0;
  let sq = 0;
  for (let y = y0; y < y1; y += 2) {
    for (let x = 0; x < img.width; x += 2) {
      const i = (y * img.width + x) * 4;
      const l = (0.2126 * img.data[i] + 0.7152 * img.data[i + 1] + 0.0722 * img.data[i + 2]) / 255;
      sum += l;
      sq += l * l;
      n++;
    }
  }
  if (n === 0) return 0;
  const mean = sum / n;
  return Math.sqrt(Math.max(0, sq / n - mean * mean));
}

/** Share (0-1) of sampled pixels equal to the most common colour: about 1 for a splash or blank frame. */
export function dominantShare(img: PNG, topFraction = 0.08, bottomFraction = 0.92): number {
  const y0 = Math.floor(img.height * topFraction);
  const y1 = Math.floor(img.height * bottomFraction);
  const counts = new Map<number, number>();
  let n = 0;
  for (let y = y0; y < y1; y += 3) {
    for (let x = 0; x < img.width; x += 3) {
      const i = (y * img.width + x) * 4;
      const k = (img.data[i] << 16) | (img.data[i + 1] << 8) | img.data[i + 2];
      counts.set(k, (counts.get(k) ?? 0) + 1);
      n++;
    }
  }
  return n === 0 ? 1 : Math.max(...counts.values()) / n;
}

/**
 * True when the screen body (status bar and home indicator excluded) is one single colour: a cold-launch black, a white
 * flash or a splash without a logo. Stricter than the settle check in `stableShot`: a sparse but real screen is never blank.
 */
export function isBlankFrame(img: PNG): boolean {
  return dominantShare(img) >= 0.9995;
}

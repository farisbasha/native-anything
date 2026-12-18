// Gatsby's image pipeline as plain functions (gatsby-plugin-sharp 5.14, gatsby-remark-images 7.14, gatsby-plugin-image 3.14,
// gatsby-plugin-manifest 5.14), so the port writes the same files at the same addresses with the same bytes:
//   /static/<md5 of the source file>/<last 5 hex of the args digest>/<name>.<ext>   (pack rules keep.01 to keep.05)
// Same sharp version as the original (0.32.6), same encoder options, same argument objects.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import objectHash from 'node-object-hash';
import sharp from 'sharp';

sharp.simd(true);
sharp.concurrency(1);

const hasher = objectHash({ coerce: false, alg: 'md5', enc: 'hex', sort: { map: true, object: true, array: false, set: false } });
const DEFAULT_QUALITY = 50;
const md5 = (buf) => crypto.createHash('md5').update(buf).digest('hex');

/** gatsby-core-utils createContentDigest of an object, last five characters (createArgsDigest). */
export const argsDigest = (args) => hasher.hash(args).slice(-5);

/** File node facts Gatsby keeps for a source file. */
export function fileNode(absolutePath) {
  const buf = fs.readFileSync(absolutePath);
  const ext = path.extname(absolutePath);
  return { absolutePath, buf, digest: md5(buf), name: path.basename(absolutePath, ext), extension: ext.slice(1).toLowerCase(), base: path.basename(absolutePath) };
}

// gatsby-plugin-sharp plugin-options.js
const generalArgs = {
  quality: DEFAULT_QUALITY, jpegQuality: undefined, pngQuality: undefined, webpQuality: undefined, jpegProgressive: true,
  pngCompressionLevel: 9, pngCompressionSpeed: 4, base64: true, grayscale: false, duotone: undefined, pathPrefix: '',
  toFormat: '', toFormatBase64: '', rotate: 0,
};
function defaults(target, ...sources) {
  for (const s of sources) for (const [k, v] of Object.entries(s ?? {})) if (target[k] === undefined) target[k] = v;
  return target;
}
export function healOptions(args, fileExtension = '', defaultArgs = {}) {
  const o = defaults({}, args, { quality: DEFAULT_QUALITY }, defaultArgs, generalArgs);
  o.quality = Number.parseInt(o.quality, 10);
  o.pngCompressionLevel = Number.parseInt(o.pngCompressionLevel, 10);
  o.pngCompressionSpeed = Number.parseInt(o.pngCompressionSpeed, 10);
  o.toFormat = o.toFormat.toLowerCase();
  o.toFormatBase64 = o.toFormatBase64?.toLowerCase();
  o.base64Width = o.base64Width || 20;
  if (o.toFormat === '') o.toFormat = fileExtension === 'jpeg' ? 'jpg' : fileExtension.toLowerCase();
  if (o.width === undefined && o.height === undefined) o.width = 400;
  if (o.width !== undefined) o.width = Number.parseInt(o.width, 10);
  if (o.height !== undefined) o.height = Number.parseInt(o.height, 10);
  if (o.maxWidth === undefined && o.maxHeight === undefined) o.maxWidth = 800;
  else if (o.maxWidth !== undefined) o.maxWidth = Number.parseInt(o.maxWidth, 10);
  else if (o.maxHeight !== undefined) o.maxHeight = Number.parseInt(o.maxHeight, 10);
  return o;
}
export function createTransformObject(a) {
  const o = {
    height: a.height, width: a.width, cropFocus: a.cropFocus, toFormat: a.toFormat,
    pngCompressionLevel: a.pngCompressionLevel || generalArgs.pngCompressionLevel, quality: a.quality, jpegQuality: a.jpegQuality,
    pngQuality: a.pngQuality, webpQuality: a.webpQuality, jpegProgressive: a.jpegProgressive || generalArgs.jpegProgressive,
    grayscale: a.grayscale || generalArgs.grayscale, rotate: a.rotate, trim: a.trim ? a.trim : undefined,
    duotone: a.duotone ? a.duotone : null, fit: a.fit, background: a.background,
  };
  return Object.fromEntries(Object.entries(o).filter(([, v]) => v));
}

/** Writes one resized file (process-file.js) under publicDir and returns its address and size. */
async function processTransform(file, transform, publicDir, meta) {
  const { pathPrefix, duotone, ...rest } = transform;
  const digestArgs = Object.assign(rest, duotone);
  const dir = `/static/${file.digest}/${argsDigest(digestArgs)}`;
  const src = `${dir}/${encodeURIComponent(file.name)}.${transform.toFormat}`;
  // prepareQueue: the size Gatsby reports (getDimensionsAndAspectRatio)
  const ar = meta.width / meta.height;
  let width = transform.width;
  let height = transform.height;
  if (transform.fit !== 'fill' && transform.fit !== 'inside' && transform.fit !== 'outside') {
    if (width && !height) height = Math.round(width / ar);
    if (height && !width) width = Math.round(height * ar);
  }
  const out = path.join(publicDir, dir, `${file.name}.${transform.toFormat}`);
  if (!fs.existsSync(out)) {
    const a = healOptions(transform);
    let p = sharp(file.buf, { failOn: 'warning' });
    if (!a.rotate) p = p.rotate();
    p.resize(a.width ? Math.round(a.width) : a.width, a.height ? Math.round(a.height) : a.height, { position: a.cropFocus, fit: a.fit, background: a.background })
      .png({ compressionLevel: a.pngCompressionLevel, adaptiveFiltering: false, quality: a.pngQuality || a.quality, force: a.toFormat === 'png' })
      .webp({ quality: a.webpQuality || a.quality, force: a.toFormat === 'webp' })
      .tiff({ quality: a.quality, force: a.toFormat === 'tiff' })
      .avif({ quality: a.quality, force: a.toFormat === 'avif' })
      .jpeg({ mozjpeg: false, quality: a.jpegQuality || a.quality, progressive: a.jpegProgressive, force: a.toFormat === 'jpg' });
    fs.mkdirSync(path.dirname(out), { recursive: true });
    fs.writeFileSync(out, await p.toBuffer());
  }
  return { src, width, height, aspectRatio: width / height };
}

/** gatsby-plugin-sharp fluid(): what gatsby-remark-images asks for one markdown image. */
export async function fluid(file, args, publicDir) {
  const options = healOptions(args, file.extension);
  const meta = await sharp(file.buf).metadata();
  const maxWidth = Math.min(options.maxWidth, meta.width);
  const sizes = [options.maxWidth, options.maxWidth / 4, options.maxWidth / 2, options.maxWidth * 1.5, options.maxWidth * 2]
    .filter((s) => s < meta.width);
  sizes.push(meta.width);
  sizes.sort((a, b) => a - b);
  const transforms = sizes.map((size) => {
    const t = createTransformObject(options);
    if (t.height) t.height = undefined;
    t.width = Math.round(size);
    if (options.pathPrefix) t.pathPrefix = options.pathPrefix;
    return t;
  });
  const images = [];
  for (const t of transforms) images.push(await processTransform(file, t, publicDir, meta));
  let base64;
  if (options.base64) {
    const h = Math.max(1, Math.round(options.base64Width / images[0].aspectRatio));
    const b = healOptions({ toFormat: options.toFormat, width: options.base64Width, height: h }, file.extension);
    const { data, info } = await sharp(file.buf, { failOn: 'warning' })
      .rotate()
      .resize({ width: b.width, height: b.height, position: b.cropFocus, fit: b.fit, background: b.background })
      .png({ compressionLevel: b.pngCompressionLevel, adaptiveFiltering: false, force: b.toFormat === 'png' })
      .jpeg({ quality: b.jpegQuality || b.quality, progressive: b.jpegProgressive, force: b.toFormat === 'jpg' })
      .webp({ quality: b.webpQuality || b.quality, force: b.toFormat === 'webp' })
      .toBuffer({ resolveWithObject: true });
    base64 = `data:image/${info.format};base64,${data.toString('base64')}`;
  }
  const byWidth = (a, b) => a.width - b.width;
  const originalImg = [...images].sort(byWidth).at(-1).src;
  const fallback = images.reduce((best, im) => (Math.abs(options.maxWidth - im.width) < Math.abs(options.maxWidth - best.width) ? im : best));
  const srcSet = images.map((im) => `${im.src} ${Math.round(im.width)}w`).join(',\n');
  const typeOf = { png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp', avif: 'image/avif' };
  const density1 = images[sizes.findIndex((s) => s === maxWidth)];
  const presentationWidth = density1.width;
  return {
    base64, aspectRatio: images[0].aspectRatio, src: fallback.src, srcSet, srcSetType: typeOf[options.toFormat] ?? `image/${meta.format}`,
    sizes: options.sizes || `(max-width: ${presentationWidth}px) 100vw, ${presentationWidth}px`, originalImg, presentationWidth,
  };
}

/** gatsby-plugin-sharp generateImageData() for a constrained image with no width, as `gatsbyImageData(formats: ...)` asks. */
export async function imageData(file, formats, publicDir) {
  const meta = await sharp(file.buf).metadata();
  const small = await sharp(file.buf).resize(200, 200, { fit: 'inside', withoutEnlargement: true }).toBuffer();
  const { dominant } = await sharp(small).stats();
  const hex = (r, g, b) => `#${(b | (g << 8) | (r << 16) | (1 << 24)).toString(16).slice(1)}`;
  const backgroundColor = dominant ? hex(dominant.r, dominant.g, dominant.b) : '#000000';
  const width = meta.width;
  const aspectRatio = meta.width / meta.height;
  // responsiveImageSizes, constrained: densities 0.25, 0.5, 1, 2 of the width, never wider than the source
  const densities = Array.from(new Set([1, 0.25, 0.5, 1, 2])).sort();
  const sizes = Array.from(new Set(densities.map((d) => Math.round(d * width)).filter((s) => s <= meta.width))).sort((a, b) => a - b);
  const primary = { png: 'png', jpeg: 'jpg', jpg: 'jpg', webp: 'webp', avif: 'avif' }[meta.format];
  const shared = { fit: 'cover', cropFocus: sharp.strategy.attention };
  const set = async (toFormat) => {
    const out = [];
    for (const s of sizes) {
      const w = Math.round(s);
      const t = createTransformObject({ ...shared, width: w, height: Math.round(w / aspectRatio), toFormat });
      out.push(await processTransform(file, t, publicDir, meta));
    }
    return out;
  };
  const srcSetOf = (imgs) => imgs.map((im) => `${im.src} ${im.width}w`).join(',\n'); // getSrcSet
  const sizesAttr = `(min-width: ${width}px) ${width}px, 100vw`;
  const main = await set(primary);
  const sources = [];
  if (primary !== 'avif' && formats.includes('avif')) sources.push({ srcSet: srcSetOf(await set('avif')), type: 'image/avif', sizes: sizesAttr });
  if (primary !== 'webp' && formats.includes('webp')) sources.push({ srcSet: srcSetOf(await set('webp')), type: 'image/webp', sizes: sizesAttr });
  return {
    layout: 'constrained', backgroundColor, width, height: meta.height,
    images: { fallback: { src: main[sizes.indexOf(width)].src, srcSet: srcSetOf(main), sizes: sizesAttr }, sources },
  };
}

/** gatsby-plugin-manifest: the icons and the favicon, resized with `fit: contain` on a transparent background. */
export async function manifestIcons(iconPath, publicDir, icons) {
  for (const icon of icons) {
    const size = Number.parseInt(icon.sizes.substring(0, icon.sizes.lastIndexOf('x')), 10);
    const out = path.join(publicDir, icon.src);
    fs.mkdirSync(path.dirname(out), { recursive: true });
    await sharp(iconPath, { density: Math.min(2400, Math.max(1, size)) })
      .resize({ width: size, height: size, fit: 'contain', background: { r: 255, g: 255, b: 255, alpha: 0 } })
      .toFile(out);
  }
}

/** gatsby-source-filesystem publicURL: the file copied unchanged to /static/<md5>/<name><ext>. */
export function publicURL(file, publicDir) {
  const rel = `/static/${file.digest}/${file.base}`;
  const out = path.join(publicDir, rel);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  if (!fs.existsSync(out)) fs.writeFileSync(out, file.buf);
  return rel;
}

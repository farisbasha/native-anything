// Markdown to HTML as gatsby-transformer-remark 6.14 does it, with the remark plugins lumen configures, in its order:
// remark 13 (remark-parse 9) + remark-gfm 1 + remark-footnotes 3 (inlineNotes), each plugin changes the markdown tree, then
// mdast-util-to-hast 10 and hast-util-to-html 7 with dangerous HTML allowed. The same versions as the original's lockfile:
// a newer remark writes different HTML (pack rule markdown.01).
// Plugins: gatsby-remark-images (maxWidth 960, withWebp), -responsive-iframe, -autolink-headers, -prismjs, -copy-linked-files,
// -smartypants, -external-links. Prism and iframes have nothing to do in this content and are not ported (PORT-LOG.md).
import path from 'node:path';
import slugger from 'github-slugger';
import isRelativeUrl from 'is-relative-url';
import escape from 'lodash/escape.js';
import toHast from 'mdast-util-to-hast';
import toString from 'mdast-util-to-string';
import remarkFootnotes from 'remark-footnotes';
import remarkGfm from 'remark-gfm';
import remarkParse from 'remark-parse';
import retext from 'retext';
import smartypants from 'retext-smartypants';
import toHtml from 'hast-util-to-html';
import unified from 'unified';
import visit from 'unist-util-visit';
import { fileNode, fluid } from './images.mjs';

const IMAGE_OPTIONS = {
  maxWidth: 960, withWebp: true, pathPrefix: '', wrapperStyle: '', backgroundColor: 'white', linkImagesToOriginal: true,
  showCaptions: false, markdownCaptions: false, withAvif: false, tracedSVG: false, loading: 'lazy', decoding: 'async',
  disableBgImageOnAlpha: false, disableBgImage: false,
};
const SUPPORTED = new Set(['jpeg', 'jpg', 'png', 'webp', 'tif', 'tiff', 'avif']);
const ANCHOR_ICON =
  '<svg aria-hidden="true" focusable="false" height="16" version="1.1" viewBox="0 0 16 16" width="16"><path fill-rule="evenodd" d="M4 9h1v1H4c-1.5 0-3-1.69-3-3.5S2.55 3 4 3h4c1.45 0 3 1.69 3 3.5 0 1.41-.91 2.72-2 3.25V8.59c.58-.45 1-1.27 1-2.09C10 5.22 8.98 4 8 4H4c-.98 0-2 1.22-2 2.5S3 9 4 9zm9-3h-1v1h1c1 0 2 1.22 2 2.5S13.98 12 13 12H9c-.98 0-2-1.22-2-2.5 0-.83.42-1.64 1-2.09V6.25c-1.09.53-2 1.84-2 3.25C6 11.31 7.55 13 9 13h4c1.45 0 3-1.69 3-3.5S14.5 6 13 6z"></path></svg>';

/** gatsby-remark-images: a local markdown image becomes the wrapper, the blurred placeholder and a <picture>. */
async function images(tree, dir, publicDir) {
  const nodes = [];
  visit(tree, 'image', (node) => nodes.push(node));
  for (const node of nodes) {
    const url = node.url.split('?')[0];
    const ext = path.extname(url).split('.').pop();
    if (!isRelativeUrl(node.url) || !SUPPORTED.has(ext)) continue;
    // path.join(dir, url): "/image.jpg" is the file next to the markdown, like "./image.jpg" (pack rule images.02)
    const file = fileNode(path.join(dir, url));
    const r = await fluid(file, IMAGE_OPTIONS, publicDir);
    const name = url.split('/').pop().replace(/\.[^/.]+$/, '');
    const alt = escape(node.alt ? node.alt : name.replace(/[^A-Z0-9]/gi, ' '));
    const title = node.title ? escape(node.title) : '';
    const style = '\n      width: 100%;\n      height: 100%;\n      margin: 0;\n      vertical-align: middle;\n      position: absolute;\n      top: 0;\n      left: 0;'.replace(/\s*(\S+:)\s*/g, '$1');
    const webp = await fluid(file, { ...IMAGE_OPTIONS, toFormat: 'WEBP' }, publicDir);
    const sources = `
            <source
              srcset="${webp.srcSet}"
              sizes="${webp.sizes}"
              type="${webp.srcSetType}"
            />
          `.trim();
    const imageTag = `
        <picture>
          ${sources}
          <source
            srcset="${r.srcSet}"
            sizes="${r.sizes}"
            type="${r.srcSetType}"
          />
          <img
            class="gatsby-resp-image-image"
            src="${r.src}"
            alt="${alt}"
            title="${title}"
            loading="lazy"
            decoding="async"
            style="${style}"
          />
        </picture>
      `.trim();
    const ratio = `${(1 / r.aspectRatio) * 100}%`;
    const bg = ` background-image: url('${r.base64}'); background-size: cover;`;
    let html = `
  <span
    class="gatsby-resp-image-background-image"
    style="padding-bottom: ${ratio}; position: relative; bottom: 0; left: 0;${bg} display: block;"
  ></span>
  ${imageTag}
  `.trim();
    html = `
  <a
    class="gatsby-resp-image-link"
    href="${r.originalImg}"
    style="display: block"
    target="_blank"
    rel="noopener"
  >
    ${html}
  </a>
    `.trim();
    html = `
    <span
      class="gatsby-resp-image-wrapper"
      style="position: relative; display: block; margin-left: auto; margin-right: auto; max-width: ${r.presentationWidth}px; "
    >
      ${html}
    </span>
    `.trim();
    node.type = 'html';
    node.value = html;
  }
}

/** gatsby-remark-autolink-headers: an id, `position:relative;` and the anchor link before the heading's text. */
function autolinkHeaders(tree) {
  const slugs = slugger();
  slugs.reset();
  visit(tree, 'heading', (node) => {
    const id = slugs.slug(toString(node), false);
    node.data ??= {};
    node.data.id ??= id;
    node.data.htmlAttributes ??= {};
    node.data.hProperties ??= {};
    node.data.htmlAttributes.id ??= id;
    node.data.hProperties.id ??= id;
    node.data.hProperties.style ??= 'position:relative;';
    node.children.unshift({
      type: 'link', url: `#${id}`, title: null, children: [],
      data: { hProperties: { 'aria-label': `${id.split('-').join(' ')} permalink`, class: 'anchor before' }, hChildren: [{ type: 'raw', value: ANCHOR_ICON }] },
    });
  });
}

/** gatsby-remark-smartypants: each text node through retext-smartypants. */
function smartQuotes(tree) {
  visit(tree, 'text', (node) => {
    node.value = String(retext().use(smartypants, {}).processSync(node.value));
  });
}

/** gatsby-remark-external-links: an absolute link opens a new tab. */
function externalLinks(tree) {
  const set = (link, url) => {
    if (isRelativeUrl(url)) return;
    link.data = { hProperties: { target: '_blank', rel: 'nofollow noopener noreferrer' } };
  };
  const defs = {};
  visit(tree, 'definition', (d) => {
    defs[d.identifier] ??= d;
  });
  visit(tree, 'linkReference', (link) => {
    const def = defs[link.identifier];
    if (def?.url) set(link, def.url);
  });
  visit(tree, 'link', (link) => set(link, link.url));
}

const parser = unified().use(remarkParse).use(remarkGfm).use(remarkFootnotes, { inlineNotes: true });

/** The `html` field of a markdown node. `dir` is the folder of the markdown file. */
export async function markdownToHtml(markdown, dir, publicDir) {
  const tree = parser.runSync(parser.parse(markdown));
  await images(tree, dir, publicDir);
  autolinkHeaders(tree);
  smartQuotes(tree);
  externalLinks(tree);
  return toHtml(toHast(tree, { allowDangerousHtml: true }), { allowDangerousHtml: true });
}

// gatsby-plugin-image's <GatsbyImage> for a constrained image (gatsby-plugin-image 3.14). Two renders, as the original has:
// - the server render (dist/gatsby-image.js): the sizer, the dominant-colour placeholder, a <picture> whose addresses wait in
//   data-srcset and data-src, a <noscript> copy, and the inline script that swaps them in; srcSet without its line breaks;
// - the browser render after a client-side navigation (dist/lazy-hydrate-*.js renderImageToString): the image already loaded
//   (opacity 1, placeholder 0), srcSet as the image data keeps it (",\n" between candidates), the <noscript> copy as markup.
// The markup is set as HTML so React never compares what the inline script changed (pack rule images.05).
import { site } from '@/lib/site';
import { ImageWrapper } from './image-wrapper';

interface ImageProps {
  path: string;
  alt: string;
  className?: string;
}

const SWAP =
  'const t="undefined"!=typeof HTMLImageElement&&"loading"in HTMLImageElement.prototype;if(t){const t=document.querySelectorAll("img[data-main-image]");for(let e of t){e.dataset.src&&(e.setAttribute("src",e.dataset.src),e.removeAttribute("data-src")),e.dataset.srcset&&(e.setAttribute("srcset",e.dataset.srcset),e.removeAttribute("data-srcset"));const t=e.parentNode.querySelectorAll("source[data-srcset]");for(let e of t)e.setAttribute("srcset",e.dataset.srcset),e.removeAttribute("data-srcset");e.complete&&(e.style.opacity=1,e.parentNode.parentNode.querySelector("[data-placeholder-image]").style.opacity=0)}}';

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const Image = ({ path, alt, className }: ImageProps) => {
  const data = site().avatar;
  if (!data || !site().site.author.photo.includes(path)) return null;
  const { width, height, backgroundColor, images } = data;
  const sizer = `data:image/svg+xml;charset=utf-8,%3Csvg%20height='${height}'%20width='${width}'%20xmlns='http://www.w3.org/2000/svg'%20version='1.1'%3E%3C/svg%3E`;
  const flat = (v: string) => v.replace(/\n/g, '');
  const sources = (attr: string) =>
    images.sources.map((s) => `<source type="${s.type}" ${attr}="${esc(flat(s.srcSet))}" sizes="${esc(s.sizes)}"/>`).join('');
  const img = (src: string, srcset: string) =>
    `<img data-gatsby-image-ssr="" data-main-image="" style="opacity:0" sizes="${esc(images.fallback.sizes)}" decoding="async" loading="lazy" ${src}="${esc(images.fallback.src)}" ${srcset}="${esc(flat(images.fallback.srcSet))}" alt="${esc(alt)}"/>`;
  const ssrHtml =
    `<div style="max-width:${width}px;display:block"><img alt="" role="presentation" aria-hidden="true" src="${esc(sizer)}" style="max-width:100%;display:block;position:static"/></div>` +
    `<div aria-hidden="true" data-placeholder-image="" style="opacity:1;transition:opacity 500ms linear;background-color:${backgroundColor};position:absolute;top:0;left:0;bottom:0;right:0"></div>` +
    `<picture>${sources('data-srcset')}${img('data-src', 'data-srcset')}</picture>` +
    `<noscript><picture>${sources('srcSet')}${img('src', 'srcSet')}</picture></noscript>` +
    `<script type="module">${SWAP}</script>`;
  const sizerAttr = sizer.replace(/'/g, '&#x27;');
  const picture = `<picture>${images.sources.map((s) => `<source type="${s.type}" srcSet="${esc(s.srcSet)}" sizes="${esc(s.sizes)}"/>`).join('')}<img width="${width}" height="${height}" data-main-image="" style="object-fit:cover;opacity:1" sizes="${esc(images.fallback.sizes)}" decoding="async" loading="lazy" src="${esc(images.fallback.src)}" srcSet="${esc(images.fallback.srcSet)}" alt="${esc(alt)}"/></picture>`;
  const clientHtml =
    `<div style="max-width:${width}px;display:block"><img alt="" role="presentation" aria-hidden="true" src="${sizerAttr}" style="max-width:100%;display:block;position:static"/></div>` +
    `<div aria-hidden="true" data-placeholder-image="" style="opacity:0;transition:opacity 500ms linear;background-color:${backgroundColor};position:absolute;top:0;left:0;bottom:0;right:0;object-fit:cover"></div>` +
    `${picture}<noscript>${picture}</noscript>`;
  return (
    <ImageWrapper
      className={['gatsby-image-wrapper', 'gatsby-image-wrapper-constrained', className].filter(Boolean).join(' ')}
      ssrHtml={ssrHtml}
      clientHtml={clientHtml}
    />
  );
};

export { Image };

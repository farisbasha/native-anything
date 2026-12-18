'use client';
// What the original's browser code does after every route change, as one effect on the path:
// - gatsby-plugin-image: put the waiting addresses of each [data-main-image] in place and fade the placeholder out when loaded
//   (on the first load the inline scripts have already done it; running it again changes nothing);
// - gatsby-remark-images (gatsby-browser.js onRouteUpdate): hide each markdown image until it has loaded, then show it over a
//   white inset shadow and hide its blurred background.
import { usePathname } from 'next/navigation';
import { useEffect } from 'react';
import { markHydrated } from './hydrated';

export function ImageLoader() {
  const pathname = usePathname();
  useEffect(() => {
    void pathname;
    markHydrated();
    for (const img of Array.from(document.querySelectorAll<HTMLImageElement>('img[data-main-image]'))) {
      if (img.dataset.src) {
        img.setAttribute('src', img.dataset.src);
        img.removeAttribute('data-src');
      }
      if (img.dataset.srcset) {
        img.setAttribute('srcset', img.dataset.srcset);
        img.removeAttribute('data-srcset');
      }
      for (const s of Array.from(img.parentNode?.querySelectorAll<HTMLSourceElement>('source[data-srcset]') ?? [])) {
        s.setAttribute('srcset', s.dataset.srcset ?? '');
        s.removeAttribute('data-srcset');
      }
      const placeholder = img.parentNode?.parentNode?.querySelector<HTMLElement>('[data-placeholder-image]');
      const show = () => {
        img.style.opacity = '1';
        if (placeholder) {
          placeholder.style.opacity = '0';
          placeholder.style.transition = 'opacity 500ms linear';
        }
      };
      if (img.complete) show();
      else img.addEventListener('load', show, { once: true });
    }
    for (const wrapper of Array.from(document.querySelectorAll('.gatsby-resp-image-wrapper'))) {
      const background = wrapper.querySelector<HTMLElement>('.gatsby-resp-image-background-image');
      const image = wrapper.querySelector<HTMLImageElement>('.gatsby-resp-image-image');
      if (!background || !image) continue;
      const complete = () => {
        background.style.opacity = '0';
        image.style.opacity = '1';
        image.style.color = 'inherit';
        image.style.boxShadow = 'inset 0px 0px 0px 400px white';
        image.removeEventListener('load', onLoad);
        image.removeEventListener('error', complete);
      };
      const onLoad = () => {
        background.style.transition = 'opacity 0.5s 0.5s';
        image.style.transition = 'opacity 0.5s';
        complete();
      };
      image.style.opacity = '0';
      image.addEventListener('load', onLoad);
      image.addEventListener('error', complete);
      if (image.complete) complete();
    }
  }, [pathname]);
  return null;
}

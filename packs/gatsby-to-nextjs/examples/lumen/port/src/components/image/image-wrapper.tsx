'use client';
// The wrapper element of <GatsbyImage>: the server's markup on the first load (hydration keeps it as it is), the browser's
// markup when the page is rendered after a client-side navigation.
import { hasHydrated } from '@/components/image-loader/hydrated';

export function ImageWrapper({ className, ssrHtml, clientHtml }: { className: string; ssrHtml: string; clientHtml: string }) {
  const html = hasHydrated() ? clientHtml : ssrHtml;
  return (
    <div
      data-gatsby-image-wrapper=""
      className={className}
      suppressHydrationWarning
      // biome-ignore lint/security/noDangerouslySetInnerHtml: gatsby-plugin-image's markup, built from our own image data
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}

---
when: phase=port|fix, mode=app
level: must
check: review
evidence: packs/gatsby-to-nextjs/proof/PORT-LOG.md (entries 4, 8, 11); packs/gatsby-to-nextjs/examples/lumen/port/scripts/images.mjs; packs/gatsby-to-nextjs/examples/lumen/port/src/components/image/image.tsx
---
# Images: gatsby-plugin-image and gatsby-remark-images

The addresses and bytes are in `original-behaviour.md` (keep.01 to keep.05). These rules are about producing them and the markup.

| id | Gatsby | Next.js | Why |
|---|---|---|---|
| images.01 | `gatsby-plugin-sharp` resizes at build time | A static export cannot use the `next/image` optimizer: generate the files in the content step with the same sharp version and options, and write plain `<picture>`/`<img>` markup | `images.unoptimized` alone gives other files at other addresses. |
| images.02 | gatsby-remark-images resolves an image path with `path.join(<folder of the markdown>, url)`, so `/image.jpg` is the file next to the markdown | Resolve it the same way | Four lumen posts write `/image.jpg`; a site-root lookup finds nothing. |
| images.03 | The sharp of the original's build machine (Linux, prebuilt libvips) | Build the port's images on Linux too and compare there; the same sharp version on macOS writes other bytes | Every JPEG and WebP differed on a Mac and was identical on Linux. |
| images.04 | gatsby-remark-images replaces an image with a wrapper, a blurred 20 px placeholder and a `<picture>`; its `onRouteUpdate` hides the image until it has loaded | Write the same HTML into the markdown's HTML and run the same `onRouteUpdate` code (pages.07) | The markup is in the feed too; the placeholder shows until the image loads. |
| images.05 | `<GatsbyImage>` renders one markup on the server (addresses in `data-src`, an inline swap script, line breaks taken out of `srcSet`) and another in the browser after a client-side navigation (the image already loaded, `srcSet` with its `,\n`, the `<noscript>` copy as markup) | Render both as the wrapper's inner HTML: the server one on the first load, the browser one once the page has hydrated | Set as HTML, React never fights the inline script; the browser one is what the page holds after a navigation. |

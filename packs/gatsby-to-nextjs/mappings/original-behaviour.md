---
when: phase=plan|port|fix, mode=app
level: must
check: review
evidence: packs/gatsby-to-nextjs/proof/PREREG.md (two builds of lumen e112818); gatsby-plugin-sharp 5.14.0 index.js, plugin-options.js, process-file.js, image-data.js; gatsby-remark-images 7.14.0 index.js; gatsby-plugin-manifest 5.14.0 gatsby-node.js; gatsby-plugin-feed 5.14.0 internals.js
---
# What a Gatsby site does that the port must keep

Read from the plugins' published sources at the versions the sample pins and from two builds of the sample. These are the
addresses and bytes a visitor, a feed reader or a search engine already has; the Next.js side must produce the same ones.

| id | Gatsby | Next.js | Why |
|---|---|---|---|
| keep.01 | `gatsby-plugin-sharp` writes a resized image to `/static/<md5 of the source file>/<last 5 hex of the args digest>/<name>.<ext>` | Write the same path: md5 of the file's bytes, then `createContentDigest(args).slice(-5)` (`node-object-hash` 2, md5, objects sorted, arrays not) of the transform object | The feed's item HTML and the pages name these files; a new name breaks old links and changes the feed. |
| keep.02 | The transform object is `createTransformObject(...)`: only truthy keys of height, width, cropFocus, toFormat, pngCompressionLevel (9), quality, jpegProgressive (true), grayscale, rotate, trim, duotone, fit, background; `pathPrefix` and `duotone` are removed before the digest | Build the same object; take `cropFocus` from the installed sharp (`sharp.strategy.attention` is 17 in sharp 0.32.6, not 16) | One extra or missing key changes every digest. |
| keep.03 | `gatsby-remark-images` (fluid): widths maxWidth/4, /2, x1, x1.5, x2 kept below the source width, plus the source width; JPEG quality 50 progressive, WebP quality 50 with `withWebp`; a 20 px blurred placeholder | Generate the same widths and formats with the same sharp version (0.32.6) and options | The bytes are compared; another encoder or quality gives other bytes and other pixels. |
| keep.04 | `gatsbyImageData` (constrained, no width): densities 0.25, 0.5, 1, 2 of the source width that are not wider than the source; `fit: cover`, `cropFocus: attention`; placeholder `dominantColor` from sharp `stats().dominant` of a 200 px copy | Same sizes, formats (AUTO, WEBP, AVIF as the query asks) and the dominant colour as the wrapper's background | The avatar of every page and its placeholder colour. |
| keep.05 | `gatsby-plugin-manifest` resizes the icon with `fit: contain` on a transparent background to 48 ... 512 and `favicon-32x32.png`, and adds `?v=<md5 of the icon file>` to every icon address | Same sizes, same query string, manifest JSON in the same key order | The head links and the manifest name these addresses. |
| keep.06 | `gatsby-plugin-feed` uses `rss` 1.2.2; with no `site_url` the channel `<link>` is the library's default `http://github.com/dylang/node-rss`, and `<generator>` is `GatsbyJS` | Build the feed with the same library and the same options, the default link included | Feed readers compare items by guid and link; the channel fields are what the original wrote. |
| keep.07 | `<lastBuildDate>` of the feed is the build's clock; the order of `<url>` entries in `sitemap-0.xml` changes from one build to the next | Do not try to match them; the API proof's normaliser drops the date and sorts the entries | Two builds of the same commit differ in exactly these (PREREG.md). |
| keep.08 | Gatsby 5 writes every page as `<path>/index.html` and its `Link` renders hrefs with a trailing slash (`trailingSlash: "always"`) | `trailingSlash: true` with `output: "export"` | Old addresses and links end in `/`. |

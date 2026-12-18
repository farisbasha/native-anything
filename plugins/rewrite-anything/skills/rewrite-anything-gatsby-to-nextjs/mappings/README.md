# Mappings and their evidence

| Mapping | What it covers | Evidence |
|---|---|---|
| [original-behaviour.md](original-behaviour.md) | addresses, image files, icons, feed and sitemap that a Gatsby build writes and a port keeps | [PREREG.md](../proof/PREREG.md) (two builds of the sample); the published sources of gatsby-plugin-sharp 5.14.0, gatsby-remark-images 7.14.0, gatsby-plugin-manifest 5.14.0, gatsby-plugin-feed 5.14.0 (`npm pack <name>@<version>`) |
| [data-layer.md](data-layer.md) | GraphQL queries, sort ties, nulls, groups, File nodes, time zone of the build | [PORT-LOG.md](../proof/PORT-LOG.md) entries 6, 12, 14; the port's `scripts/build-content.mjs` and `src/lib/site.ts` |
| [pages-and-routing.md](pages-and-routing.md) | `createPages`, trailing slashes, `Link`, the 404 page, `Head`, `gatsby-ssr` and `gatsby-browser` APIs, CSS modules | [PORT-LOG.md](../proof/PORT-LOG.md) entries 7, 10, 11; the port's `src/app/` and `scripts/copy-404.mjs` |
| [images.md](images.md) | images without the `next/image` optimizer, markdown image paths, the platform of sharp, the two renders of `<GatsbyImage>` | [PORT-LOG.md](../proof/PORT-LOG.md) entries 4, 8, 11; the port's `scripts/images.mjs` and `src/components/image/` |


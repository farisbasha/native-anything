# Mappings and their evidence

| Mapping | What it covers | Evidence |
|---|---|---|
| [original-behaviour.md](original-behaviour.md) | addresses, image files, icons, feed and sitemap that a Gatsby build writes and a port keeps | [PREREG.md](../proof/PREREG.md) (two builds of the sample); the published sources of gatsby-plugin-sharp 5.14.0, gatsby-remark-images 7.14.0, gatsby-plugin-manifest 5.14.0, gatsby-plugin-feed 5.14.0 (`npm pack <name>@<version>`) |

The port's rules (GraphQL data layer, `createPages`, `gatsby-browser`/`gatsby-ssr` APIs, images in Next.js) come from the port log
once the port exists.

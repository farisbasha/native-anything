---
when: phase=port|fix, mode=app
level: must
check: review
evidence: packs/gatsby-to-nextjs/proof/PORT-LOG.md (entries 6, 14, 15, 16); packs/gatsby-to-nextjs/examples/lumen/port/scripts/build-content.mjs; packs/gatsby-to-nextjs/examples/lumen/port/src/lib/site.ts
---
# Gatsby's data layer in Next.js

Gatsby builds one GraphQL data layer from source plugins and lets pages query it. A static Next.js export needs none of it: read the
same content files once at build time and give the pages plain data.

| id | Gatsby | Next.js | Why |
|---|---|---|---|
| data.01 | `gatsby-source-filesystem` + `gatsby-transformer-remark`, then `graphql` page queries and `useStaticQuery` | One content step before `next build` reads every file into a JSON file; server components read it with `fs` (`src/lib/site.ts`) | Static queries in client components would ship the whole site to the browser; server components read it at build time only. |
| data.02 | `sort: { frontmatter: { date: DESC } }` leaves posts with the same date in node creation order, which follows when parallel file reads finish: it changes from build to build | Read the files in sorted path order and sort stably; build the original with `UV_THREADPOOL_SIZE=1`, which makes its order the sorted path order too | On hosted runners the original put two same-date posts in either order (E E E Q Q Q Q over 7 builds); with one thread 5 of 5 builds agree. |
| data.03 | A field the query asks for and a file lacks is `null`, so `({ description = fallback })` does not apply | Keep `null`/`undefined`: `<meta name="description">` is written without `content`, as the original's page template does | The pages of lumen have no description; the original's tag has no content attribute. |
| data.04 | `group(field: ...)` returns groups sorted by `fieldValue` | Count, then sort by the value (code-point order) | The tags and categories lists come out in this order. |
| data.05 | A frontmatter value naming a file next to the markdown (`socialImage: "./image.jpg"`) is a File node; `publicURL` is a copy at `/static/<md5 of the file>/<name><ext>` | Copy the file to the same address and use it | The social metas name this address. |
| data.06 | Dates formatted with `toLocaleDateString` at build time use the build machine's time zone | Build with `TZ=UTC`, as the hosted original builds | A Mac in another zone wrote every date one day later. |

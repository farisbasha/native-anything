# `rwa assess` on real web apps

Cards recorded on 16 Dec 2026 with `rwa assess <dir> --md`. The projects were only read: nothing was installed,
built or run. Page and handler counts of the two Next.js apps were checked against their source trees.

| Project | Licence | Commit | Card |
| --- | --- | --- | --- |
| [likui628/next-fullstack-realworld-app](https://github.com/likui628/next-fullstack-realworld-app) (Next.js 14 App Router, Prisma, NextAuth, next-intl) | MIT | `896dad6` | [card](next-fullstack-realworld-app.md) |
| [jimleestone/next-real-world](https://github.com/jimleestone/next-real-world) (Next.js 12 Pages Router, GraphQL served from `pages/api`) | MIT | `ed60a30` | [card](next-real-world.md) |
| [jackli01030/shiyi-math-practice](https://github.com/jackli01030/shiyi-math-practice) (Vite + React 18, no router: views switch by state) | MIT | `75e9ca2` | [card](shiyi-vite.md) |

What the cards show about the limits: the GraphQL endpoint is one `ANY` API route (the real verbs live inside Apollo),
and the Vite app has no router, so its four `src/pages/*` files are listed as screens with an unknown route (marked as a guess).
Regenerate with `rwa assess <dir> --md`; the discovery behind it is `rwa routes <dir> --json`.
Method and limits: [docs/assess-frameworks.md](../../docs/assess-frameworks.md).

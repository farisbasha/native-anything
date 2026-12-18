# Port log: gatsby-to-nextjs

The lumen blog (Gatsby 5.14.6, `e112818`) to Next.js 16 as a static export. Written while porting, in the order things happened.

## What I read

- The original at the pin: `gatsby-config.ts`, `gatsby-node.ts`, `gatsby-browser.ts`, `gatsby-ssr.ts`, `internal/gatsby/*`
  (`create-pages`, `on-create-node`, `on-render-body`, `wrap-root-element`, the queries), `src/templates/*`, `src/components/*`,
  `src/hooks/*`, `content/config.json` and the markdown.
- The published sources at the versions of the original's lockfile (`npm pack <name>@<version>`): gatsby-plugin-sharp 5.14.0
  (`index.js`, `plugin-options.js`, `process-file.js`, `image-data.js`, `utils.js`), gatsby-remark-images 7.14.0 (`index.js`,
  `gatsby-browser.js`, `constants.js`), gatsby-plugin-image 3.14.0 (`gatsby-ssr.js`, `dist/gatsby-image.js`,
  `dist/index.browser-*.js`, `dist/lazy-hydrate-*.js`), gatsby-plugin-manifest 5.14.0, gatsby-plugin-feed 5.14.0, gatsby-plugin-sitemap
  6.14.0, gatsby-transformer-remark 6.14.0 (`extend-node-type.js`), gatsby-remark-autolink-headers, -external-links, -smartypants,
  gatsby-core-utils 4.14.0 (`create-content-digest.js`), gatsby 5.14.6 (`cache-dir/navigation.js`, `route-announcer-props.js`),
  @alxshelepenok/diesel-extensions and react-hooks (`useCoilPersistedState`, `useLocalStorage`).
- This repository: `docs/web-proofs.md`, `docs/api-proofs.md`, `packs/wordpress-to-nextjs` (feeds and every address),
  `packs/react-vite-to-nextjs` (Next.js export, `mutants.sh`).

## Log

1. lumen's newest commits are Astro (`0a33000`, September 2026, "replace gatsby with astro"). The last commit whose
   `package.json` has no Astro is `e112818`; that is the pin (PREREG.md).
2. The lockfile is binary `bun.lockb` and the original's workflow used bun `latest`. bun 1.3.9 (newest on the pin's date) with
   `--frozen-lockfile` builds it, in Docker on a Linux box and on hosted runners (A/A run 50186324250). `build-original.sh`.
3. Two builds of the pin differ in `<lastBuildDate>` of the feed and in the order of the sitemap's `<url>` entries, nothing else a
   visitor reads. Declared in PREREG.md before the port; the normaliser drops the date and sorts the entries.
4. Image addresses: the 12 remark-image addresses came out right at the first try from `createTransformObject` + node-object-hash;
   the avatar's 9 did not. Hypothesis: `cropFocus` is `sharp.strategy.attention`, which I had written as 16; in sharp 0.32.6 it
   is 17. With 17 all 9 match. The port takes the constant from the installed sharp (`scripts/images.mjs`). -> keep.02
5. I started writing the port at 07:40 while CI of the pre-registration (#528) ran; PREREG.md was committed (`eb38d8cf`) before
   any port file and was merged unchanged in its criteria (the only later commits added the hosted A/A result and moved
   `web-proof.json`).
6. First local API run against the port: 80 of 103 addresses differ. Every date on the lists is one day late: the Mac builds in
   its own time zone, the original was built in UTC. Built with `TZ=UTC`: only the 404 page and the feed differ. -> data.06
7. The 404 page: Next.js adds `<meta name="robots" content="noindex">` to its not-found page and to a page rendered for `/404`,
   and writes `404.html` from `not-found.tsx`. The original's has no such tag. `scripts/copy-404.mjs` takes the tag out of the
   `/404/` page and copies it to `404.html`, as Gatsby writes both. -> pages.04
8. The feed's items differ in the blurred placeholder (`data:image/jpeg;base64,...`) and the resized files differ in bytes when the
   port is built on the Mac. Built on Linux (Docker `node:22`, the same sharp 0.32.6): 47 of the 48 files the content step writes
   are byte-identical to the original's build; the 48th is `rss.xml` (its `lastBuildDate`). -> images.03
9. A copy of the port made with macOS `tar` carried AppleDouble `._index.md` files, and the content step read them as 7 more
   markdown files on Linux. The proofs build from a git checkout, which has none; not a rule.
10. First local web run (desktop): 13 of 16 states fail, the sidebar has no styles. `gatsby-plugin-sass` exports CSS-module classes
    in camelCase (`styles.sidebarAuthor` for `.sidebar-author`); Next.js keeps them as written, so the lookups are `undefined`.
    Renamed the selectors in the seven module files that had kebab-case names. -> pages.10
11. Second run: the three client-side navigation states fail, the others pass at 0 px. The original announces "Navigated to <h1>"
    in Gatsby's route announcer, and after a navigation `<GatsbyImage>` holds its browser markup (the `<noscript>` copy is read as
    the avatar link's text). Added the Gatsby root wrappers and the announcer (gatsby `cache-dir/navigation.js`), and the browser
    markup of `<GatsbyImage>` derived from `lazy-hydrate`'s `renderImageToString` and the image data (`srcSet` joined by `,\n`
    as `getSrcSet` writes it). -> pages.09, images.05
12. Local runs after that (this Mac and its Chrome, the Linux-made images): web 16 of 16 on desktop and 16 of 16 on the phone, structure,
    pixels and console; API 103 of 103, no finding.
13. Not ported, on purpose: Sentry (no DSN at build, `Sentry.init` does nothing), prism and responsive iframes (no content uses them),
    gatsby-remark-copy-linked-files (no linked files), raw `<img>` tags inside markdown HTML (none in the content).
14. The page template: `description` is `null` for pages, so the template's `description = fallback` default never applies and the
    original's description metas have no content. The port passes `undefined`. -> data.03

15. Hosted web run 50212608377 (branch `gatsby/port-main`): 30 of 32. `home@desktop-1280` and `theme-dark@desktop-1280` fail: in the
    original the judge job built, "The Quantum Leap in Digital Architecture" comes before "Exploring the Depths of Innovation";
    the port (and both fb-box builds a and b) has Exploring first. The two posts have the same date (`2016-09-01T23:46:37.121Z`),
    so their order is a tie of the date sort, and the original resolves it differently from build to build: the hosted API run
    50212612107 built the original with Exploring first and passed 103 of 103. Not a port bug; the original disagrees with itself.
    The tie rule I had drafted (data.02, "ties keep sorted-path order") is wrong and was removed. Six clean builds on the fb box
    all came out Exploring first; the order flipped only on a hosted runner. Measured on runners in run 50218075958 (README).
16. Measured on runners (run 50218075958): default builds of the original give E E E Q Q Q Q over seven builds, `GATSBY_CPU_COUNT=1`
    still varies, `UV_THREADPOOL_SIZE=1` gives E and one sitemap order on all five. With one libuv thread the file reads finish in
    the order chokidar found the files (sorted paths), which is the order the port reads them. Published as pre-registration
    amendment 1 (#550) before any further judged run; `build-original.sh` sets it. -> data.02, pre-port.07


- keep.02: from entry 4
- data.02: from entries 15 and 16
- pre-port.07: from entries 15 and 16
- data.03: from entry 14
- data.01, data.04, data.05: from entry 12 (the API proof passes every list, tag and social image address); the port's `scripts/build-content.mjs`
- pages.01, pages.02, pages.03, pages.05 to pages.08: from entry 12; the port's `src/app/`, `src/components/link/`, `src/hooks/use-theme.ts`
- images.01, images.02, images.04: from entries 4 and 8; the port's `scripts/images.mjs` and `scripts/markdown.mjs`
- data.06: from entry 6
- pages.04: from entry 7
- pages.09: from entry 11
- pages.10: from entry 10
- images.03: from entry 8
- images.05: from entry 11

## Not turned into rules

- Entry 5: how this port was scheduled, not a property of the pair.
- Entry 9: a property of copying files with macOS `tar`, not of Gatsby or Next.js.
- Entry 13: what this content does not use; a site that has code blocks needs prism's markup ported too.

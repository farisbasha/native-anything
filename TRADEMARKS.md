# Trademarks and third-party logos

## Our marks

The MIT licence covers the code and the documentation. It does not grant rights to the name "rewrite-anything", the
project logo (the Wildcard mark: the `*` that means "anything" in code, with one arm stretched into a tick, and the
lockup of the mark with the "rewrite-anything" logotype; the files are in [`brand/logo/`](brand/logo)), or the "verified"
and "stable" badges. You may use the name to refer to the project. Forks and other tools must use different artwork and
wording for their own proofs. How the mark may be shown: [docs/BRAND.md](docs/BRAND.md).

## Third-party names and logos

Technology names (React, Swift, Laravel and so on) are trademarks of their owners. They appear here to say which
stacks a migration starts from or ends at. Nothing here is endorsed by, affiliated with or sponsored by their
owners.

Rules this repository follows:

1. **A logo is shown for referential use.** Owner decision (17 Dec 2026): every technology on our posters is shown with its
   logo, to say which stacks a migration starts from or ends at, and is removed on request (see "If you are an owner and
   want a change"). Each decision is recorded in [`brand/tech/allowlist.json`](brand/tech/allowlist.json) with the date
   and, where one was read, the guideline URL and its clause.
2. **Apple marks are text only.** Swift, SwiftUI and iOS are set as text next to our own phone icon; the Apple logo is
   never used. A technology without an official file (AngularJS) is text too.
3. **Unmodified.** A logo is the owner's file (CI checks its sha256) or the simple-icons path as shipped (CI checks it matches), in the owner's official colour,
   on a plain white plate so the colour is the same on light and dark pages. Where an owner publishes an official file, that
   file is preferred over the simple-icons glyph and should replace it. It is never recoloured, rotated,
   cropped, animated, outlined, or merged into our own logo.
4. **No implied endorsement.** Third-party marks are never larger or more prominent than ours (the poster build checks
   it), never appear in the project's own mark or name, and every poster carries the line "Logos are trademarks of their
   owners; no endorsement implied".

## Current decisions

Decided on 17 Dec 2026 by the owner: logos for referential use, removed on request. The guideline pages read on 16 and
17 Dec, and the clause of each, stay recorded in the allow-list.

| Decision | Technologies | Why |
| --- | --- | --- |
| Logo, official file | Django, Ruby on Rails, Vue.js (logo by Evan You, CC BY-NC-SA 4.0), Kotlin | Owner's SVG, unmodified |
| Logo, simple-icons glyph | React, React Native, Next.js, Expo, Flutter, Jetpack Compose, Node.js, Express, Spring, Spring Boot, PostgreSQL, Go, Rust, Angular (Google, CC BY 4.0), Laravel, NestJS, FastAPI, Hono, Fastify, Flask, Gin, WordPress, Symfony, jQuery, TypeScript | Owner decision, referential use; removed on request |
| Text with our icon | Swift, SwiftUI (Apple), AngularJS (no official file to show), and technologies not on posters (Android, Docker, MySQL, GitHub Actions, coding agents) | Apple marks are never drawn; the rest are not shown as logos |

The full list, with the artwork source, guideline link and date of every entry, is generated from the allow-list into
[`brand/THIRD-PARTY-LOGOS.md`](brand/THIRD-PARTY-LOGOS.md).

Glyphs for the simple-icons entries come from [simple-icons](https://github.com/simple-icons/simple-icons) 16.41.0 (CC0). simple-icons
says that brand logos belong to their owners and that users must follow each owner's guidelines; the CC0 licence
covers the artwork files only, not the trademarks.

Owner notices that apply to the names above: Android is a trademark of Google LLC. Node.js and Express are
trademarks of the OpenJS Foundation. Swift and SwiftUI are trademarks of Apple Inc. Docker and the Docker logo are
trademarks of Docker, Inc. Oracle and MySQL are trademarks of Oracle and/or its affiliates. Next.js and Vercel are
trademarks of Vercel, Inc. GitHub, GitHub Actions and GitHub Copilot are trademarks of GitHub, Inc. Postgres and
PostgreSQL are trademarks of the PostgreSQL Community Association of Canada. WordPress is a trademark of the WordPress
Foundation. The Angular logo is by Google, used under CC BY 4.0. Rust is a trademark of the Rust Foundation. All other marks belong to their owners.

## Legends

Some owners ask for their own ownership or endorsement wording wherever their mark is shown. That wording goes in the mark's
allow-list entry (`legend`). Every poster that shows the mark, as a logo or as text, adds it to its footer next to the line
above. The list below is generated from the allow-list:

<!-- brand:legends:start (generated from brand/tech/allowlist.json by `node build.mjs tech`) -->
| Mark | Owner | Legend shown on every poster that shows the mark | Source |
|---|---|---|---|
| CodeIgniter | CodeIgniter Foundation | The CodeIgniter mark is owned and may be registered by the CodeIgniter Foundation. rewrite-anything is an independent open source project and has not been authorized, sponsored, or otherwise approved by the CodeIgniter Foundation. | [guideline](https://codeigniter.com/the-fine-print) |
<!-- brand:legends:end -->

## If you are an owner and want a change

Open an issue titled "trademark: <name>" and say what to remove or how you want the name shown. The maintainers
switch the entry to `text` in the allow-list and regenerate the posters.

## Adding a technology (contributors)

1. Add an entry to `brand/tech/allowlist.json` with the guideline URL, today's date and decision `text`.
2. Only if the owner's guideline allows third-party use of the logo: set `logo`, put the simple-icons slug in
   `simpleIconsSlug`, explain in `reason`, and run `cd brand && npm ci && npm run build`.
3. `npm run check` in `brand/` fails when an entry is incomplete or a logo file differs from simple-icons.

## Permission requests (owner step)

Owners that ask for written permission or reserve their marks, and would need an email before a logo is shown: Expo, Vercel (Next.js), Docker, OpenJS (Node.js, Express), Laravel, Anthropic, OpenAI, Google (Flutter, Android, Compose), Broadcom (Spring), Meta (React). Apple (Swift, SwiftUI) offers no programme for this use.

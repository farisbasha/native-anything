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

1. **Text first.** A name is set as text, next to a small original icon for its kind (phone, web, server,
   database). That is the default for every technology.
2. **A logo is drawn only when the owner's guidelines allow it** and the decision is recorded in
   [`brand/tech/allowlist.json`](brand/tech/allowlist.json): the guideline URL, the date it was read, and the
   decision (`logo` or `text`). When a guideline is missing, unclear or restrictive, the decision is `text`.
3. **Unmodified.** A logo is the owner's file (CI checks its sha256) or the simple-icons path as shipped (CI checks it matches), in the owner's official colour,
   on a plain white plate so the colour is the same on light and dark pages. Where an owner publishes an official file, that
   file is preferred over the simple-icons glyph and should replace it. It is never recoloured, rotated,
   cropped, animated, outlined, or merged into our own logo.
4. **No implied endorsement.** Third-party marks are never larger or more prominent than ours, never appear in
   the project's own mark or name, and every poster carries the line "Logos are trademarks of their owners; no
   endorsement implied".
5. **Apple, Google, Meta, OpenJS and similar marks are text only** unless a guideline page says otherwise. The Apple
   logo is never used.

## Current decisions

Re-read on 16 Dec 2026 (Angular, WordPress, Fastify, React, Next.js, Expo, Flutter, Rust and Go on 17 Dec 2026) with a "referential use" standard: show the unmodified logo wherever the owner's guideline permits
saying "this works with X"; text only where the guideline forbids it or needs a licence. The clause behind every decision is
in [`brand/tech/allowlist.json`](brand/tech/allowlist.json).

| Decision | Technologies | Why |
| --- | --- | --- |
| Logo, official file | Django (§1 Service Identification), Ruby on Rails ("we support Rails" use needs no permission), Vue.js (OK in open-source projects; art is CC BY-NC-SA 4.0, logo by Evan You), Kotlin (official logo bundle, full colour) | Owner's SVG, unmodified |
| Logo, simple-icons glyph | Angular (press kit: logo graphics under CC BY 4.0, black default variant), Rust (logos under CC BY; unmodified use in publications allowed; shown for Axum), TypeScript (branding page offers it for general marketing), Laravel (non-commercial open-source use permitted), Hono, NestJS, FastAPI (no trademark policy published; nominative use, removed on request) | Glyph is the official mark |
| Text with a category icon | Node.js, Express (OpenJS: no logo "on posters, brochures ... websites, or other marketing materials" without permission), Docker (logos only after authorisation), PostgreSQL (logo not to be shown with other logos), Spring and Spring Boot (logo reserved to Broadcom), WordPress (permission needed for use in a project; no use in advertising), Fastify (no policy found), Go (logo near other logos needs review), Swift, SwiftUI (Apple), React, React Native (Meta: name only), Expo, Next.js, Flutter, Android, Jetpack Compose, GitHub Actions, Claude, Cursor, Codex, GitHub Copilot, MySQL, Gin, Flask | Guideline forbids it, needs a licence, or none could be read |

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
Foundation. The Angular logo is by Google, used under CC BY 4.0. The Rust logo is by the Rust Foundation, used under CC BY. All other marks belong to their owners.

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

---
name: rewrite-anything-gatsby-to-nextjs
description: Port a Gatsby site (markdown blog or docs site) to a static Next.js export one page template at a time and check every page and every old address against the original with rwa. Use when asked to rewrite, migrate or port a Gatsby site (or some of its templates) to Next.js.
---

# Gatsby to Next.js

Port a Gatsby site to Next.js (App Router, `output: "export"`) template by template, keeping every page, its old address, the feed,
the sitemap, the manifest and the resized images the same, and prove it with a web proof (pages in a browser) and an API proof
(every address the original answers). This pack is pre-registered on one blog (lumen, Gatsby 5.14); its rules come from that port and its port log.

## Guardrails

- Do not change the original. It is the reference, quirks included (a disabled link that points to `/`, a page 2 at `/page/1`).
- A template is done only when its pages pass both proofs: the same pixels and structure, and the same address, status and facts.
- Keep a `MAPPING.md` next to the port: every original file (templates, `gatsby-node`, `gatsby-ssr`, `gatsby-browser`, plugins), the
  new file, every rule used.
- Keep the content files as they are: the port reads the same markdown and images, it does not export them once.
- Never read the original's built output from the port or its build: compute addresses and images from the sources and the rules.

## Method

1. **Inventory.** List the templates of `createPages` and `src/pages/`, the GraphQL page and static queries, the `gatsby-node`,
   `gatsby-ssr` and `gatsby-browser` APIs, and every plugin in `gatsby-config` with its options.
2. **Build the original once.** From its pinned commit with its own lockfile (`checklists/pre-port.md`); build it twice and diff
   the output to find what changes between builds.
3. **List every address.** Crawl the served build: pages, feed, sitemaps, manifest, icons, images (`examples/lumen/crawl.mjs`).
4. **Port one template.** Read the template and everything it renders, then use `mappings/`.
5. **Compare.** Run the web proof and `rwa prove api`; fix the port, never the original.
6. **Report.** Keep the reports and the port log with the port.

## Rules in this pack

Ids are short; the full id is `gatsby-to-nextjs/<id>`. Cite them in your mapping rows. Every file below starts with front matter
(`when`, `level`, `check`, `evidence`) and every rule has an id; see `docs/rules/STYLE.md`.

| File | Phases | Areas | Rule ids |
|---|---|---|---|
| [checklists/done-when.md](checklists/done-when.md) | prove, signoff | all | `done-when.*` (5) |
| [checklists/per-unit.md](checklists/per-unit.md) | port, fix | all | `per-unit.*` (5) |
| [checklists/pre-port.md](checklists/pre-port.md) | plan, scaffold | all | `pre-port.*` (7) |
| [mappings/original-behaviour.md](mappings/original-behaviour.md) | plan, port, fix | all | `keep.*` (8) |
| [mappings/data-layer.md](mappings/data-layer.md) | port, fix | data | `data.*` (6) |
| [mappings/pages-and-routing.md](mappings/pages-and-routing.md) | port, fix | routing, browser APIs, styles | `pages.*` (10) |
| [mappings/images.md](mappings/images.md) | port, fix | images | `images.*` (5) |

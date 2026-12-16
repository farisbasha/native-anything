---
title: Contribute a migration pack
description: Add a framework pair to rewrite-anything without touching the engine. Scaffold, fill in, prove, open a pull request.
slug: start/contribute
sidebar:
  order: 4
---

A **pack** teaches an agent to port one pair, for example Vue to React or Laravel to Express. It is data only: Markdown, a manifest and a few snippets. You do not touch the engine, and nothing in your pack is ever executed by the project.

## 1. Pick your path

@@CONTRIB_TABLE@@

Most of these are small. A new pair is the largest, and the rest of this page is about it.

## 2. Scaffold (five minutes)

```sh
git clone https://github.com/farisbasha/rewrite-anything && cd rewrite-anything
npm ci && npm run build
node dist/src/cli.js new pack vue-to-react --maintainer your-github-handle   # add --mode api for a backend pair
node dist/src/cli.js pack ready vue-to-react
```

You get `packs/vue-to-react/` with every file the checker wants and a `TODO(pack)` wherever you must write something. `pack ready` lists everything a pull request still needs, each item with the command that fixes it.

## 3. Fill it in

Copy the shape of the gold pack for your kind: [`expo-to-swiftui`](https://github.com/farisbasha/rewrite-anything/tree/main/packs/expo-to-swiftui) for applications, [`express-to-fastify`](https://github.com/farisbasha/rewrite-anything/tree/main/packs/express-to-fastify) for backends. Never type a `status`: it is computed from the [proof ledger](@BASE@/evidence/), so you earn the level, you do not claim it.

The full guide, with the mapping and checklist formats, is [Writing a pack](@BASE@/packs/writing-a-pack/) and the [style guide](@BASE@/packs/style-guide/).

## 4. Prove it

A pack is **experimental** until this project's workflow has reproduced a proof. For a backend pair, `rwa new proof <pack-id>` scaffolds the proof folder. Ask a maintainer to start the hosted proof; it runs the judge from the base commit, so your pack cannot change how it is judged.

## 5. Open the pull request

```sh
node dist/src/cli.js pack check packs/vue-to-react
node dist/src/cli.js poster vue-to-react     # the pack card
```

`pack check` runs on your machine and in CI and tells you what to fix. Your pull request gets its own page on this site, with your proof numbers and known gaps, generated from `pack.yaml` and the report. You never edit the site.

Need an idea? See the [good first issues](https://github.com/farisbasha/rewrite-anything/blob/main/docs/good-first-issues.md). Asking before you start is always fine: [open an issue](https://github.com/farisbasha/rewrite-anything/issues/new?template=request_migration.yml).

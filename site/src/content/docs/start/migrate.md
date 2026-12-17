---
title: Migrate my application
description: Check what it would take to move your application to a new framework, then rewrite it one screen or endpoint at a time and prove each one.
slug: start/migrate
sidebar:
  order: 2
---

You will get a first result without building anything: a **portability card** for your application, and the list of migrations that already cover your stack.

## 1. See if your stack is covered (one minute)

Open [Pick your migration](/rewrite-anything/migrations/) and find your current framework in the "from" column. A row marked **verified** has a proof you can check; **experimental** means the method exists but no reproduced proof does.

## 2. Assess your application (one minute)

You need Node.js 20 or newer. Point `assess` at the project folder:

```sh
npx rewrite-anything assess ../my-project
```

It reads the manifests (nothing is built or run) and prints a card with the framework, size, risky parts, a rough effort and the packs that match. Add `--json`, `--md` or `--svg card.svg` to share it. Estimates are rough and never a promise; effort is only estimated for React Native / Expo and React web. For other stacks `rwa detect` still reads your folder and lists what it found.

## 3. Check your machine

```sh
npx rewrite-anything doctor
```

It says what your kind of migration needs: Xcode and Maestro for iOS, `adb` for Android, Docker for backends.

## 4. Start the migration

```sh
npx rewrite-anything init --agent claude    # or codex | cursor | copilot | all
npx rewrite-anything start
npx rewrite-anything next
```

`next` prints the one step to do now. Do it (or let [your coding agent](/rewrite-anything/start/agent/) do it) and run `next` again. A unit is finished only when `rwa prove <unit>` prints PASS; at the end `rwa signoff` writes the hand-over.

## 5. Read the answer

The proof compares the original and the port with scripts: pixels and element positions for screens; responses, database rows, emails and webhooks for backends. If something differs you get its exact place, not a score. What a result means: [concepts](/rewrite-anything/concepts/). Real examples: [the evidence page](/rewrite-anything/evidence/).

## What this does not do

It measures; your agent writes the port. First screen of an application and still frames only: animations, gestures and scrolling content still need your own tests.

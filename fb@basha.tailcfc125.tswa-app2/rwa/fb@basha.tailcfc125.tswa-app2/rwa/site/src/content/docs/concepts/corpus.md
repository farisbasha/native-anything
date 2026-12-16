---
title: Corpus
description: "The exact inputs a comparison ran on: routes for apps, requests for APIs."
sidebar:
  order: 2
---

The corpus is the list of things that were compared, written into the report (`corpus.kind`, `count`, `items`). A result that is not in the corpus is not claimed.

- **App mode:** routes (screens). Streakly has five: `/settings`, `/new`, `/edit/h1`, `/` and `/habit/h1`. Dynamic routes need a **seed** that writes the same fixture into both apps, so both show the same data.
- **API mode:** requests. You can import a Bruno collection, a Postman v2.1 collection or an OpenAPI 3 document, or write requests in the config. The tool also generates edge probes from the corpus (missing fields, nulls and so on). The committed RealWorld runs replay 157 collection requests plus 212 generated probes: 369 per run.
- **Web to Expo:** named states in a flow file, each opened from a fresh page load with a frozen clock and seeded random.

Capture is deterministic where it can be: the clock is frozen, random is seeded, animations are off, and each API side starts from a clean reset command.

---
title: Proof boards
description: The real parity boards and reports, embedded. Every one is a committed file you can reproduce.
sidebar:
  order: 2
---

These are the actual boards written by `rwa report` and `rwa parity api`, committed in the repository and copied here when the site is built.

## Streakly: React Native to SwiftUI (iOS simulator)

<iframe class="board" title="Parity board: Streakly React Native to SwiftUI" src="/rewrite-anything/boards/streakly-swiftui/" loading="lazy"></iframe>

[Open full board](/rewrite-anything/boards/streakly-swiftui/) · [Report JSON](/rewrite-anything/reports/streakly-swiftui.json) · [committed report](https://github.com/farisbasha/rewrite-anything/blob/main/examples/streakly-swiftui/parity/parity-report.v0.json): 5 of 5 screens pass.

## Streakly: React Native to Jetpack Compose (real phone)

<iframe class="board" title="Parity board: Streakly React Native to Jetpack Compose" src="/rewrite-anything/boards/streakly-compose/" loading="lazy"></iframe>

[Open full board](/rewrite-anything/boards/streakly-compose/) · [Report JSON](/rewrite-anything/reports/streakly-compose.json) · [committed report](https://github.com/farisbasha/rewrite-anything/blob/main/examples/streakly-compose/parity/parity-report.v0.json): 5 of 5 screens pass on a Samsung Galaxy A22.

## One app, both natives

<iframe class="board" title="Both-natives board: SwiftUI and Compose side by side" src="/rewrite-anything/boards/streakly-both-natives/" loading="lazy"></iframe>

[Open full board](/rewrite-anything/boards/streakly-both-natives/)

## API mode: RealWorld backends

Gin against Express, and Gin against Flask (committed reports: [Gin to Express](https://github.com/farisbasha/rewrite-anything/blob/main/examples/api-realworld), [badge data](https://github.com/farisbasha/rewrite-anything/blob/main/docs/badges/api-gin-vs-express.json)): [Gin to Express report](/rewrite-anything/boards/gin-vs-express/) ([JSON](/rewrite-anything/reports/gin-vs-express.json)) and [Gin to Flask report](/rewrite-anything/boards/gin-vs-flask/) ([JSON](/rewrite-anything/reports/gin-vs-flask.json)).

<iframe class="board" title="API parity report: Gin to Express" src="/rewrite-anything/boards/gin-vs-express/" loading="lazy"></iframe>

## The trust card

<img class="on-dark" src="/rewrite-anything/posters/trust-card-dark.png" alt="Trust card: 82 of 115 planted defects caught" />
<img class="on-light" src="/rewrite-anything/posters/trust-card-light.png" alt="Trust card: 82 of 115 planted defects caught" />

How the numbers are made: [trust](/rewrite-anything/trust/). Committed result: [selftest.json](https://github.com/farisbasha/rewrite-anything/blob/main/docs/trust/selftest.json).

<style>
  .board {
    width: 100%;
    height: 34rem;
    border: 1px solid var(--rwa-border);
    border-radius: 14px;
    background: #fff;
  }
</style>

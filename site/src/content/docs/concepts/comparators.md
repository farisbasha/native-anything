---
title: Comparators
description: The scripts that judge a difference. Deterministic, tested with planted defects, never a model.
sidebar:
  order: 4
---

A comparator turns two captures into findings, and a judge turns findings into `pass`, `candidate`, `close` or `fail`. Three exist today.

| Id | Mode | What it compares |
| --- | --- | --- |
| `replica` | app, iOS and Android | Pixel **ink match** (pixels that are not a flat surface colour, so a white background cannot inflate the score), **solid diff clusters** (a missing or moved element) and **element frames** from the accessibility tree. Default pass: ink at least 98.5%, no cluster over 150 px squared, labelled frames within 2 pt (thresholds as committed in [the Streakly board](https://github.com/farisbasha/rewrite-anything/blob/main/examples/streakly-swiftui/parity/board.json)). |
| `structural` | web to Expo | Texts, controls, reading order, frames and colours matched by content, not pixels. Tolerances start from a platform floor and a noise run can only widen them. |
| `api-differential` | API | Normalised status, headers and body per request, logical database state, side effects (SMTP and HTTP sinks) and an endpoint-by-role access matrix. OLD is the reference. |

Each comparator's committed measurement, with the planted-defect results: [replica and judge self-test](https://github.com/farisbasha/rewrite-anything/blob/main/docs/trust/selftest.json), [web pixel](https://github.com/farisbasha/rewrite-anything/blob/main/docs/trust/comparator-web-pixel.json), [accessibility](https://github.com/farisbasha/rewrite-anything/blob/main/docs/trust/comparator-a11y.json), [flow](https://github.com/farisbasha/rewrite-anything/blob/main/docs/trust/comparator-flow.json).

Every finding carries the measured value, the tolerance and a fix hint, so an agent can act on it. The judge is itself tested: see [trust](/rewrite-anything/trust/) for the planted-defect catch rate and the misses.

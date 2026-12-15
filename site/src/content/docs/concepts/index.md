---
title: Concepts
description: "A claim in rewrite-anything has five parts: boundary, corpus, noise floor, comparator and waivers."
sidebar:
  label: Overview
  order: 0
---

"It still works the same" is not a claim anyone can check. rewrite-anything only says something when it can say **what was compared, on which inputs, how noisy the measure is, how it was judged and what was excused**. Those are five fields in every [parity report](/rewrite-anything/reference/report-schema/).

| Part | Question it answers | Report field |
| --- | --- | --- |
| [Boundary](/rewrite-anything/concepts/boundary/) | Where does the claim stop? | `boundary` |
| [Corpus](/rewrite-anything/concepts/corpus/) | Which inputs were compared? | `corpus` |
| [Noise floor](/rewrite-anything/concepts/noise-floor/) | How different is the original from itself? | `noiseFloor` |
| [Comparators](/rewrite-anything/concepts/comparators/) | How was a difference judged? | `comparator`, `results` |
| [Waivers](/rewrite-anything/concepts/waivers/) | What was excused, and why? | `waivers` |

A **script** decides PASS or FAIL. A model may write the port and may read the findings, but it never casts the verdict. Results use four statuses: `pass`, `candidate`, `close` and `fail`; the summary verdict is `pass` only if every result passed.

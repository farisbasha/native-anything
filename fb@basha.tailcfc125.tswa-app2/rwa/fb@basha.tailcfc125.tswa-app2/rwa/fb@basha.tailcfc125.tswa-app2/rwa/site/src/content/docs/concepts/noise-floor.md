---
title: Noise floor
description: How much the original differs from itself between two runs. A threshold below that is meaningless.
sidebar:
  order: 3
---

Before a difference between old and new means anything, you need to know how different the **original is from itself**. Capture it twice, compare the two, and call the worst difference the noise floor.

- **App mode:** `rwa parity --noise-floor` captures each original state several times (default 3) and compares the pairs with the production comparators. Thresholds derived from the floor are never tightened below the defaults, only widened when the original is unstable. The Android Streakly run measured 3 captures and 3 pairs per screen, with worst ink match 100% and no cluster or frame offset: the defaults already clear the floor.
- **API mode:** the OLD backend is run twice from a clean reset with the same corpus. Anything that also differs between the two OLD runs is marked noise and not counted. The committed RealWorld runs compared 369 requests and **0 differed**.

A report records `noiseFloor.status` as `measured` or `not-measured`. The iOS Streakly proof is **not measured** yet: its run history holds one capture per original state, and the live simulator run is still to do. The report says so rather than leaving it out.

---
title: Boundary
description: The line a claim holds inside, and what it explicitly does not cover.
sidebar:
  order: 1
---

The boundary says what one result is about (`unit`), what the check covers and, just as important, what it **excludes**. Anything not listed under `covers` is not claimed.

For the Streakly SwiftUI proof the boundary is:

- **Unit:** screen, first viewport, still frame.
- **Covers:** pixel "ink" match with the status bar and home indicator masked; solid diff clusters (missing or moved elements); labelled element frames from the accessibility tree.
- **Excludes:** anything below the first viewport; dark mode, Dynamic Type, RTL, other locales and device sizes; animations, gestures and behaviour; network, storage and side effects.

For API mode the unit is one HTTP request plus a logical database table, side effect and endpoint-by-role cell, and the exclusions include load, streaming, websockets, uploads, and tables that have no logical mapping.

Why it matters: a green board on a first viewport says nothing about scrolling, and the report says so in its own words. The boundary is printed on every board and in the JSON, so a reader cannot take away more than was measured.

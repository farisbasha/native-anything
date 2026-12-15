---
title: Waivers
description: Every excused difference is listed in the report, with a reason, and audited by a command.
sidebar:
  order: 5
---

Some differences are real but by design. React Native reports a stretched text box where SwiftUI reports the glyph box, so widths differ. A **waiver** excuses that class of difference, and it must be written down: an `id`, a `scope`, the `rule` and the `reason`. The Streakly report has one, `text-box-rule`: an element passes when its origin (or centre or trailing edge) and height match.

Waivers cannot hide: they are part of the report, shown on the board, and checked by:

```sh
rwa waivers audit
```

It lists every waiver, mask, offset and tolerance a proof relies on, and exits non-zero when one has no justification. The committed audit covers 13 allowances, two calibrated offsets verified against Swift source, and 32 recorded runs. API reports can carry waivers too (the Gin to Express report has none).

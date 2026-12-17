# Captures reproduce their numbers

A proof report is only evidence if someone can get its numbers again from files in the repository. This page says
which files those are and how CI keeps it true.

## What is evidence and what is a picture

- **Captures** are the full-size original and native screenshots a proof run judged (1179 x 2556 on an iPhone 16,
  1080 x 2400 on the emulator, 1080 x 2408 on the Galaxy A22). They are listed in
  [`capture-sets.json`](capture-sets.json) next to the report they back and the device geometry the judge needs.
- **Board images** (`img/` next to a board's `index.html`) are 393 px wide thumbnails made by `rwa report`. They are
  pictures for people. They are never judged: re-judging a thumbnail with the device geometry gives different numbers,
  because the masks and every edge pixel change. (Mistaking them for captures is why three sets once looked as if they
  did not reproduce; see the correction in [aa-tolerance.md](aa-tolerance.md).)

## The check

```sh
npm run build
node scripts/trust/check-captures.mjs                # every screen of every set (the weekly run)
node scripts/trust/check-captures.mjs --sample 1     # one screen per set, picked from $GITHUB_SHA (every pull request)
node scripts/trust/check-captures.mjs --set streakly-compose-a22
```

It fails when:

- a screen's ink, content or raw match differs from the report by more than 0.01, or its largest cluster differs at all,
  or a report that says `pass` no longer passes the pixel rule on its own captures;
- a pixel proof report in the repository is neither a set, a byte-identical copy of one, nor on `displayOnly` with a reason;
- a capture or its thumbnail is missing, or a thumbnail is not the 393 px resize of its capture;
- the manifest names a different tool version than the report was recorded with;
- a derived board (`streakly-both-natives`) holds an image that is not byte-identical to its source set's thumbnail, or
  shows an ink number its source set does not record.

The check re-judges with the current judge and prints the tool version that recorded the report next to the one that
re-judged it. An older judge cannot be run here. If a change to the judge is made on purpose and a set stops reproducing,
re-generate that report from its captures with the new judge (and say so in the change); never edit a number by hand.

## Geometry

The judge needs scale, status bar and home indicator height. iOS runs record them in `trust/fixture.json`. Android runs read
them from the device and did not store them, so those sets say `RECOVERED, not recorded` in their `geometry.source`: the stated
values reproduce all screens exactly, and the manifest says how much room the masks have. The check never searches for a
geometry that matches; it uses the stored one.

## Adding a set

1. Commit the final original and native pair of each screen as `<dir>/<screen>/original.png` and `native.png` (from the run
   artifact: `runs/<screen>/<last iteration>/`), small ones only.
2. Add an entry to `capture-sets.json`: `id`, `report`, `judgeVersion` (the report's `tool.version`), `captures`,
   `geometry`, optional `thumbnails` and `uncovered` (a screen without a committed capture, with the reason).
3. Run the check. A report whose full-size captures are not kept goes on `displayOnly` with the reason, never silently.

# Eighth sample: no-copying audit of the port, before the run

Done by the lane on the port as pushed by the porting agent (commit `d5cb76ff`), before the port pull request and before any native capture.
Rule: no coordinate, size, colour or text in the port may be read from the original's captures or from the judge's output (LANE rule, pack
`SKILL.md` "No copying the answer").

Method: every numeric literal in the port's own TypeScript (not `src/rwa-rn-tree.ts` and `src/determinism.ts`, which are the pack's snippets),
except 0, 1, -1, 2 and 100, is looked up in the original's source (`src/**` and `index.html` at the pinned commit, with CSS units) and in every
`rect` and `textRect` of the 15 web reference trees the porter had. Script: `audit.py` in the lane's notes (a plain number search, not a proof).

| Class | Count | What |
|---|---|---|
| In the original's source | all other literals | CSS and JSX values |
| Only in the captures | 3 | `-260` (the drawer's `width: 260px` in the CSS, as a translate), `356` and `384` in comments (384 dp is the registered width, 356 = 384 - 2 x 14 of `.page` padding) |
| Neither | 19 | gradient end points from `175deg` and stop `48%` in the CSS; Inter's `hhea` ascent and descent (1984, 494 of 2048) from the font file for `line-height: normal`; Chrome's default button font size 13.333 px; a 10000 dp off-screen measuring box; an SVG tick path; dates in comments |

Result: **nothing in the port was found to be read from the captures.** The port log says the screenshots and trees were read for structure
only, and the older example ports (taskify, guarita-log) only for `package.json`, `app.json` and `index.ts` shape. Criterion 4 of the
registration is met.

`src/rwa-rn-tree.ts` is a byte copy of the judge's snippet; `ci.json` (moved by the lane from the port folder to this folder, where the workflow
reads it) equals the one in PREREG.md, key for key.

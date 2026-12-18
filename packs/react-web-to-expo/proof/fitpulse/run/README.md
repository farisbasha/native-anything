# Tenth web-to-Expo sample (FitPulse): the registered run

**Verdict: NO-GO, 0 of 13 states pass.** Run [50221958898](https://github.com/farisbasha/rewrite-anything/actions/runs/50221958898)
on main `60be25b7`, judge `c7485ca9` (the registered `ad086920` after the 18 December history rewrite, same tree), flow sha256 `5559747e…`.
`judge.json` checks: judge commit, walker equals the judge's snippet, workflow same as the judge's, everything outside the port and proof folders
equal to the judge: all true. Full output: `structural.txt`.

Earlier dispatch: [50215911783](https://github.com/farisbasha/rewrite-anything/actions/runs/50215911783) stopped in its first step on the
registered `npm ci` (the original has no lockfile). Nothing was compared. The amendment is disclosed in `PREREG.md` (#546). This run is the only comparison.

| State | Coverage | Matched |
|---|---|---|
| login | 71% | 12/17 |
| register | 75% | 12/16 |
| register-mismatch | not captured | - |
| today | 86% | 24/28 |
| menu | 90% | 46/51 |
| exercises | 88% | 29/33 |
| exercises-chest | 88% | 29/33 |
| session | 82% | 18/22 |
| session-add | 66% | 27/41 |
| history | 94% | 59/63 |
| body | 87% | 27/31 |
| challenges | 87% | 27/31 |
| settings | 89% | 34/38 |

What failed, by count of findings (the lane's reading, after the run):

- **Closed off-canvas sidebar (120 of 192 "missing").** The original leaves its closed sidebar in the page, off screen and readable by a screen reader.
  The port unmounts it while it is closed. In every signed-in state that is 14 labels.
- **Positions (165).** Mostly one offset: the top bar sits 8.7 dp higher in 10 states, and everything under it follows.
- **Icons and glyphs.** 22 images missing (icons not exposed as images). A leading "✓" or "💪" is joined into the text in the port but separate in
  the original: the same kind of title-icon split as the eighth sample.
- **Sizes.** Buttons stretched to full width ("Sync steps": 352 dp wide in the port, 122 dp in the original).
- **Selects.** Three select fields show no value and are buttons in the port, but text fields with a value in the original.
- **Welcome toast.** Missing in 10 states. The port's toast is gone after 3.2 s; the original's is still on screen when the web side captures.
  Not yet checked whether the web capture pauses timers.
- **`register-mismatch`.** Not captured: the capture script did not scroll before typing. Found by the porter's launch step and fixed after the
  registration (#544).

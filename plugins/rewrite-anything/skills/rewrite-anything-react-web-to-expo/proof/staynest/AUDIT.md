# Twelfth sample: no-copying audit of the port, before the run

Done by the lane on the port as pushed by the porting agent (commit `fdaf3505` on `expogate7/staynest-port`), before the port pull request and
before any native capture. Method as for the eleventh sample: every numeric literal in the port's own TypeScript (not the two snippets, comments
left out), except 0, 1, -1, 2 and 100, looked up in the original's source (with CSS units) and in every `rect` and `textRect` of the 15 web reference
trees the porter had; and every string literal and JSX text of the port that is in a reference tree but not in the original's source.

| Class | Count | What |
|---|---|---|
| Only in the captures | 24 | each derived in the code from the source: 22.5 (15 px x line-height 1.5), 40.5 (22.5 + 2 x 9 padding), 14.72 and 21.6 (0.92 and 1.35 rem), 306 (the card's content box: 352 - 2 x 1 border - 2 x 22 padding), 65 (recharts' 5 margin + 60 axis), -248 (`.sidebar { width: 248px }` placed off screen, `a11y.10`), 11 (half of a 22 box), 21 (a switch knob from its CSS sizes), 61 (a mulberry32 constant) |
| Neither | 122 | more `rem` and `em` conversions, recharts layout defaults, Chrome's control defaults from `proof/platform/ua-controls.txt`, font metrics |
| Strings only in the captures | 1 | "Sat, 14 Mar", in a comment of `src/lib/format.ts` that documents the date format (not drawn) |

Result: **nothing in the port was found to be read from the captures.** `src/rwa-rn-tree.ts` is a byte copy of the judge's snippet; `ci.json` equals
the one in PREREG.md.

Porting history, disclosed: one fresh `claude -p` session with the plain brief and the attribution settings off, typechecking on the fb Linux box
(`fbcheck.sh`, no build on the Mac). The coordinator asked all lanes to wrap up while it read the screenshots of its first launch; the lane stopped
the session and resumed the same session to write `LAUNCH.md` and `PORT-LOG.md`. Launch (`LAUNCH.md`, run 50455241100 on `51a92c1c`): 9 of 9 routes
open, 15 of 15 states reached. Two later fixes (a range value drawn over its track; a role badge as nested text) change no route or state and were
not launched again. The pack's 5 MB cap was met by moving the fourth sample's recorded trees to `examples/expo-trust` (in this pull request).

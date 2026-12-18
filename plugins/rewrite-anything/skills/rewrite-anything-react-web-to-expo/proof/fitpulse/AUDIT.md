# Tenth sample: no-copying audit of the port, before the run

Done by the lane on the port as pushed by the porting agent (commit `2dbc080e`), before the port pull request and before any native capture.
Method as for the eighth and ninth samples: every numeric literal in the port's own TypeScript (not the two snippets), except 0, 1, -1, 2 and
100, looked up in the original's source (with CSS units) and in every `rect` and `textRect` of the 13 web reference trees the porter had.

| Class | Count | What |
|---|---|---|
| Only in the captures | 11 | font sizes computed from the source's `rem` and `em` (1.05rem = 16.8, 1.2rem = 19.2, 1.35rem = 21.6, 1.5em of 15 = 22.5), a SHA-256 constant (19), `384` in comments |
| Neither | 81 | more `rem` conversions (0.85rem = 13.6, 0.88rem = 14.08, 0.78rem = 12.48, ...), `clamp()` resolved at 384 dp, Chrome's default button size 13.333, SHA-256 and icon path data, an off-screen measuring box, a toggle knob's position from its CSS sizes |

Result: **nothing in the port was found to be read from the captures.** `src/rwa-rn-tree.ts` is a byte copy of the judge's snippet; `ci.json`
equals the one in PREREG.md.

Porting history, disclosed: the port was written in two `claude -p` sessions with the same brief. The first was stopped by a usage limit after
one launch and before it wrote `PORT-LOG.md`; the second was told so, reconstructed the first session's part of the log (marked as such) and finished.
Launch (`LAUNCH.md`): every route opens; 12 of 13 states are reached. `register-mismatch` is not: the capture script scrolls a control into view before
a tap but not before typing, and the password field is below the fold in the original too (a harness gap, found by this launch; reported, and
not changed for this run).

# Ninth sample: no-copying audit of the port, before the run

Done by the lane on the port as pushed by the porting agent (commit `28a909f6`), before the port pull request and before any native capture.
Method as for the eighth sample (`../grocery/AUDIT.md`): every numeric literal in the port's own TypeScript (not the two snippets), except 0, 1, -1,
2 and 100, looked up in the original's source (with CSS units) and in every `rect` and `textRect` of the 12 web reference trees the porter had.

| Class | Count | What |
|---|---|---|
| In the original's source | all other literals | CSS, JSX, chart options (`cutout: '76%'`) |
| Only in the captures | 4 | `20.5` in a Feather icon's SVG path (react-icons data); `384` twice in comments (the registered width); `26` in a date comment |
| Neither | 89 | Feather icon path data (78, from the icon set); chart.js defaults (bar 0.8 x 0.9 of a slot); the WHATWG e-mail pattern; computed values in comments (letter spacing in dp); a 4000 dp off-screen measuring box; a dot's radius 7 / 2; a shadow opacity of 0.13 (shadows are not compared and not in any capture) |

Result: **nothing in the port was found to be read from the captures.** The port log says the captures were read for structure only.
`src/rwa-rn-tree.ts` is a byte copy of the judge's snippet; `ci.json` (added by the lane, as registered) equals the one in PREREG.md.

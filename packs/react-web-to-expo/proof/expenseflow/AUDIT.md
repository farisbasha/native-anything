# Eleventh sample: no-copying audit of the port, before the run

Done by the lane on the port as pushed by the porting agent (commit `ca2b66df` on `expogate7/expenseflow-port`), before the port pull request and
before any native capture. Method as for samples 8 to 10, with comments now left out (they cite CSS line numbers): every numeric literal in the
port's own TypeScript (not the two snippets), except 0, 1, -1, 2 and 100, looked up in the original's source (with CSS units) and in every `rect`
and `textRect` of the 14 web reference trees the porter had. Also every string literal and JSX text of the port that is in a reference tree but not
in the original's source.

| Class | Count | What |
|---|---|---|
| Only in the captures | 4 | `360` (degrees in the pie chart's arc), `494` (Inter's descender in font units, read from the TTF) |
| Neither | 17 | chart layout fractions (recharts defaults: 10 % band gap, 80 % bar width, 1/2/2.5/5/10 tick steps), `180` (degrees), Chrome's default control font size 13.333, the UA `h3` size 18.72 (Settings, not a state), Inter's ascender 1984 and units per em 2048 |
| Strings only in the captures | 0 | |

Result: **no number or visible text in the port was found to be read from the captures.** Two accessible names were read from the web tree on purpose, as the pack's `fidelity.05` and `a11y.06` tell a porter to (a tension with the no-copying rule that the pack should resolve); both are in the `analytics` state, which passed. They come from recharts 3.11.3's own code, a dependency of the original: the legend icon's `aria-label` (`"<value> legend icon"`,
`lib/component/DefaultLegendContent.js` line 313) and the text "0" of its off-screen measuring span (`recharts_measurement_span`,
`lib/util/DOMUtils.js`). `src/rwa-rn-tree.ts` is a byte copy of the judge's snippet; `ci.json` equals the one in PREREG.md.

Porting history, disclosed: one fresh `claude -p` session with the plain brief and the attribution settings off. Before following the brief's note
about older example ports it read the scaffolding of two of them (`fitpulse-expo`, `grocery-expo`: package.json, app.json, entry and theme files)
and says it took only dependency versions and config shape from them (PORT-LOG.md, "Files read"). Launch (`LAUNCH.md`): the first launch
(50394375176) stopped while booting the emulator, before the port was built; the second (50398516830): 8 of 8 routes open, 14 of 14 states reached.

Session detail: the porter's usage report lists a second model besides the main one; it made no subagent or Task call (65 Bash, 13 Write, 7 Read, 1 ScheduleWakeup), so these are the CLI's own background calls.

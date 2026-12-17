# Seventh sample: the run (NO-GO)

Run [50015560229](https://github.com/farisbasha/rewrite-anything/actions/runs/50015560229) of `expo-dev-proof.yml`, dispatched once on main
(c143c929, the merged port) with `judge_ref` 9967f632, as [pre-registered](../PREREG.md). The run counts: [`judge.json`](judge.json) shows the
registered judge commit and flow hash, the port's in-app tree source is the judge's, the workflow is the judge's, every web tree lists the
registered Inter faces, and no state failed for a reason the registration calls infrastructure.

**Result: 3 of 14 states pass. NO-GO.** Every state was reached on both sides.

| State | Verdict | Matched | Coverage | Worst position | Worst text size |
|---|---|---|---|---|---|
| analytics | PASS | 25/25 | 100 % | 3.5 dp | 2 % |
| dashboard | PASS | 25/25 | 100 % | 1.5 dp | 2 % |
| settings | PASS | 24/24 | 100 % | 2.3 dp | 2 % |
| dashboard-scrolled | FAIL | 21/23 | 91 % | 2.3 dp | 3 % |
| menu | FAIL | 38/40 | 95 % | 1.5 dp | 3 % |
| projects-no-match | FAIL | 18/18 | 100 % | 3.6 dp | 17 % |
| projects | FAIL | 37/39 | 95 % | 3.6 dp | 17 % |
| project-created | FAIL | 40/41 | 98 % | 3.7 dp | 17 % |
| project-form-invalid | FAIL | 61/63 | 97 % | 24.2 dp | 17 % |
| project-detail | FAIL | 30/32 | 94 % | 232.4 dp | 15 % |
| tasks | FAIL | 33/35 | 94 % | 232.7 dp | 56 % |
| tasks-scrolled | FAIL | 32/36 | 89 % | 24.7 dp | 56 % |
| task-form-invalid | FAIL | 53/56 | 95 % | 232.7 dp | 56 % |
| reset-confirm | FAIL | 30/30 | 100 % | 24.1 dp | 2 % |

Raw output: [structural.txt](structural.txt). The element trees of both sides, twice, and the full report, compressed:
[`examples/expo-trust/taskify`](../../../../../examples/expo-trust/taskify/README.md) (outside the pack, which has a 5 MB cap).

## What failed, read from the trees after the run (nothing was changed or re-run)

**Checker faults the run found.** Reported here with evidence, not fixed for this run.

1. **Neighbouring badges and tags are joined on the web side only.** The comparator joins texts of one row whose gap is at most a line height
   (`coalesce`, since the first comparator). It measures the gap on each item's frame, and the frames are not the same thing on the two sides:
   on the web a badge's frame is its padded box, on the port it is the text line. Two badges 6 dp apart on the web are 26 dp apart on the port
   (dashboard-scrolled: "High" web box x 33 to 79.6, text 43 to 69.6; port text 43 to 70). So "High" and "To Do" become one text "HighTo Do" on the
   web and stay two on the port: a `missing` and two `extra` findings, and the matching of everything around them shifts. Most of the 20 `missing`
   and 55 `extra` findings are this.
2. **An undrawn space in web texts.** A tag written `#{tag}` in React is two text nodes; the web tree reads it as "# security" while the browser
   draws "#security". The drawn text is the same on both sides (x 41.0 and 40.9, width 54.3 and 54.7 dp); the strings are not.

**Port faults.** What a person would see is different.

- The "Filter by status" select sits in another place on the tasks page and the project page (x 248 against 16): everything after it moves
  (`position` and `relation` findings in tasks, task-form-invalid, project-detail).
- The buttons of both dialogs are 24 dp lower than in the original (reset-confirm, project-form-invalid); the porter wrote that it could not
  check the usable height.
- The sidebar has no Settings link (menu); the project page's avatar "W" is missing, and with it its box; one filter field is missing.
- A field shows "All Priority" where the original shows its placeholder (task-form-invalid), and the dashboard link reads as selected.

The porter's notes are in [PORT-LOG.md](../../../examples/taskify-expo/PORT-LOG.md). How many states each fault decides was not worked out
by re-judging, because any re-judge with the checker changed is not this run.

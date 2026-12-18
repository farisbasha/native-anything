# Planted defects: EmpAdmin

**No run cited.** The table below comes from a local run (see "How it ran"), which nobody else can open. It is kept as it was;
a hosted re-run of the same defects goes in its own section (#651).

Each defect went into a fresh copy of the React port, one at a time; the copy was built like the port, the states it touches were
captured with the proof's own flow steps (the mock reset before each run, and the writing states that come before a state in the flow
replayed first, in flow order), then judged at 1280 px against the jQuery original captured twice. "Caught" = at least one of the
proof's checks fails a state (structure, default pixel, or strict pixel at the noise floor); the three verdicts of every row are in
[results/mutants.tsv](results/mutants.tsv). Runner: [mutants.sh](mutants.sh), run locally with the mock on another port (see
PORT-LOG entry 11).

A control row comes first: the port unchanged, built and judged the same way, over the list, the modal and the add, update and delete
path. It passes all three checks, so a "caught" below is the defect, not the build or the data.

The first run printed `error` for the structure check of `list-not-sorted`: the runner piped each report into the parser, and the CLI
exits non-zero on a failing state before an 82 KB report was fully written to the pipe. The runner now writes each report to a file;
that row's three verdicts were recomputed from the same captures (`fail fail fail`). The two `missed` rows were added after the first
14 were all caught, to show what the flow does not see, and run with the fixed runner.

| Id | Defect | Where | Expected finding | Result | Why missed |
|---|---|---|---|---|---|
| header-text-changed | the "First Name" column reads "First name" | src/App.tsx | header text differs on `all-employees` | caught | |
| modal-title-changed | the add dialog's title reads "Add Employee:" | src/App.tsx | title differs on `add-open` | caught | |
| pager-active-lost | the current page is not marked active | src/Pagination.tsx | page 1 drawn like the others on `all-employees` | caught | |
| modal-no-backdrop | no backdrop behind an open dialog | src/App.tsx | page not dimmed on `add-open` | caught | |
| modal-stays-open | the dialog does not close after an add | src/App.tsx | dialog still shown on `add-done` | caught | |
| list-not-sorted | the list in the server's order reversed, not sorted by id | src/App.tsx | rows in another order on `all-employees` | caught | |
| page-size-5 | five rows per page, not ten | src/App.tsx | fewer rows and more pages on `all-employees` | caught | |
| page-2-ignored | the page links do nothing | src/Pagination.tsx | page 1 still shown on `page-2` | caught | |
| search-ignores-name | the search lists everyone | src/App.tsx | all rows instead of one on `search-found` | caught | |
| no-records-missing | no "No Employee records found." after an empty search | src/App.tsx | message missing on `search-none` | caught | |
| edit-not-filled | the edit dialog leaves the first name empty | src/App.tsx | empty field on `edit-open` (pixels only: the element tree names the field by its placeholder, not its value) | caught | |
| update-no-reload | an update does not reload the list | src/App.tsx | old last name still listed on `edit-done` | caught | |
| delete-keeps-row | a delete keeps the row on the page | src/App.tsx | row still listed on `delete-done` | caught | |
| dropdown-ignored | the Admin Profile menu does not open | src/App.tsx | menu missing on `admin-menu` (pixels only; the structure check passes) | caught | |
| phone-not-sent | an add sends an empty phone number | src/App.tsx | none on the flow's states | missed | An add does not reload the list, and the new employee (id 13) is on page 2, which the flow does not open after adding; the edit and delete states list page 1. |
| delete-ignores-cancel | the row is removed even when the person cancels | src/App.tsx | none on the flow's states | missed | The flow accepts every dialog (#404), so Cancel is never pressed; only a flow that dismisses the `confirm()` would show it. |

14 of 16 caught. Both misses are behaviour the flow never reaches, not a check that looked and passed.

## Hosted re-run (19 December 2026)

The same 16 defects and the control, run by the hosted workflow "Web seeded defects (hosted)", run 50397835257 on `main` at
`df621d19` (ubuntu runner, Chrome of the image, desktop 1280, the original captured twice in the same run).

**The control is not clean on the structure check**: the unchanged port fails it (pixel and strict pixel pass). A hosted web proof of
this pair the same day (run 50369468078, a preview of #694, whose tree change does not touch a page without shadow roots) fails
one state the control covers, `edit-open`, on the colour of the pencil
icon (`#333333` against `#191919`) while every pixel matches; it is not a planted defect and is left open here. So no row below is
counted as caught by the structure check: a row is caught only when a pixel check fails it, which the control passes.

| Id | Structure | Pixel | Strict pixel | Result | Why missed |
|---|---|---|---|---|---|
| header-text-changed | fail | fail | fail | caught | |
| modal-title-changed | fail | fail | fail | caught | |
| pager-active-lost | fail | fail | fail | caught | |
| modal-no-backdrop | fail | fail | fail | caught | |
| modal-stays-open | fail | fail | fail | caught | |
| list-not-sorted | fail | fail | fail | caught | |
| page-size-5 | fail | fail | fail | caught | |
| page-2-ignored | fail | fail | fail | caught | |
| search-ignores-name | fail | fail | fail | caught | |
| no-records-missing | fail | fail | fail | caught | |
| edit-not-filled | fail | fail | fail | caught | |
| update-no-reload | fail | fail | fail | caught | |
| delete-keeps-row | fail | fail | fail | caught | |
| dropdown-ignored | pass | fail | fail | caught | |
| phone-not-sent | pass | pass | pass | missed | As in the local run: the new employee is on page 2, which the flow does not open after adding. |
| delete-ignores-cancel | pass | pass | pass | missed | As in the local run: the flow accepts every dialog, so Cancel is never pressed. |

**14 of 16 caught** by the pixel checks on the hosted runner, the same rows as in the local run above; no row is an error.

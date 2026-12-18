# Planted defects

**No run cited.** The table below comes from a local run (see "How it ran"), which nobody else can open. It is kept as it was;
a hosted re-run of the same defects goes in its own section (#651).

Each defect went into a fresh copy of the React port, one at a time; the copy was built like the port, the states it touches were
captured with the proof's own flow steps (the mock reset before each run, and the writing states that come before a state in the flow
replayed first, in flow order), then judged against the jQuery original captured twice. "Caught" = at least one of the proof's checks
fails a state (structure, default pixel, or strict pixel at the noise floor); the three verdicts of every row are in
[results/mutants.tsv](results/mutants.tsv). Runner: [examples/job-listing/mutants.sh](../examples/job-listing/mutants.sh).

A control row comes first: the port unchanged, built and judged the same way, over home, sign-in, the dashboard and the create,
update and delete path. It passes all three checks, so a "caught" below is the defect, not the build or the data.

| Id | Defect | Where | Expected finding | Result | Why missed |
|---|---|---|---|---|---|
| text-changed | "Sign Up" in the navigation reads "Signup" | src/Chrome.tsx | text differs on `home` | caught | |
| truncation-off-by-one | descriptions cut at 90 characters, not 91 like the original | src/pages/index.tsx | card text differs on `home` | caught | |
| parser-repair-ignored | the detail fields nested as `<p><h6></h6>value</p>` (what the template says, not what the browser builds) | src/pages/single.tsx | spacing differs on `single` | caught | |
| carousel-next-ignored | the carousel's next arrow does nothing | src/pages/index.tsx | first slide still shown on `carousel-next` | caught | |
| guard-missing | the dashboard no longer sends a signed-out visitor to sign-in | src/pages/dashboard.tsx | dashboard instead of sign-in on `dashboard-signed-out` | caught | |
| signin-ignores-admin | sign-in lets any known user in, not only admins | src/pages/signin.tsx | none on the flow's states | missed | The flow signs in only as the admin, so letting non-admins in changes no captured state. A non-admin sign-in would show it; it reports with `alert()` in the original, which a flow cannot read. |
| no-fade | Create Job no longer fades the table out | src/pages/dashboard.tsx | table and form both shown on `create-open` | caught | |
| json-instead-of-form | jobs sent as JSON with the form content type | src/api.ts | the new job stored without its fields on `create-done` | caught | |
| list-not-emptied | the table is not emptied before it is reloaded | src/pages/dashboard.tsx | every job listed twice on `create-done` | caught | |
| option-value-sent | the update sends the option's value ("1") instead of its text | src/pages/dashboard.tsx | none on the flow's states | missed | No captured state shows a job's type after an update: the table lists id, title and company. The detail page would show it; the flow does not open it after updating. |
| select-bug-fixed | the update form no longer renames the selected job-type option | src/pages/dashboard.tsx | none for the flow's job | missed | The job the flow updates is "Part Time", the same text as the option that gets renamed, so renaming changes nothing visible. The same bug on the industry select is caught by the pixel checks in the first run's port (it shows "Marketing"). |
| delete-no-toast | no success message after a delete | src/pages/dashboard.tsx | message missing on `delete-done` | caught | |
| signup-admin | a new user is created as an admin | src/pages/signup.tsx | the dashboard instead of sign-in on `signup-not-admin` | caught | |
| logout-keeps-user | Logout leaves the stored user in `localStorage` | src/pages/dashboard.tsx | none on screen | missed | Logout still goes to sign-in; what is kept is in `localStorage`, which no check reads. A later direct load of the dashboard would show it; the flow has none after logout. |

10 of 14 caught; 7 of the 10 are behaviour that a plain page load does not show. `carousel-next-ignored` was caught by the pixel
checks only: every slide is in the DOM in both versions, so the structure is the same.

A first run of this table gave one more "caught" (`option-value-sent`): its state had been captured without the job that an earlier
state writes, so the difference was missing data, not the defect. The runner was corrected (see `done-when.05`, port log entry 19)
before the table above was taken; that first run is not counted.

How it ran: `RWA=dist/src/cli.js mutants.sh <workdir> desktop-1280`, 18 December 2026, on the final port (sign-in and sign-up
pre-rendered, entry 21 of the port log; the runner builds each copy with the port's own build steps), macOS (Apple silicon), Chrome 159.0.8154.60,
node 22, desktop viewport only, reference = the original captured twice in the first local run.

## Hosted re-run (19 December 2026)

The same 14 defects and the control, run by the hosted workflow "Web seeded defects (hosted)", run 50394400374 on `main` at
`02d938c8` (ubuntu runner, Chrome of the image, desktop 1280, the original captured twice in the same run). The control passes all
three checks.

| Id | Structure | Pixel | Strict pixel | Result | Why missed |
|---|---|---|---|---|---|
| text-changed | fail | fail | fail | caught | |
| truncation-off-by-one | fail | fail | fail | caught | |
| parser-repair-ignored | fail | fail | fail | caught | |
| carousel-next-ignored | pass | fail | fail | caught | |
| guard-missing | fail | fail | fail | caught | |
| signin-ignores-admin | pass | pass | pass | missed | As in the local run: the flow signs in only as the admin. |
| no-fade | fail | fail | fail | caught | |
| json-instead-of-form | fail | fail | fail | caught | |
| list-not-emptied | fail | fail | fail | caught | |
| option-value-sent | pass | pass | pass | missed | As in the local run: no captured state shows a job's type after an update. |
| select-bug-fixed | pass | pass | pass | missed | As in the local run: the job the flow updates already has the option's text. |
| delete-no-toast | fail | fail | fail | caught | |
| signup-admin | fail | fail | fail | caught | |
| logout-keeps-user | pass | pass | pass | missed | As in the local run: what is kept is in `localStorage`, which no check reads. |

**10 of 14 caught** on the hosted runner, every row the same as in the local run above; no row is an error.
`carousel-next-ignored` is again caught by the pixel checks only.

# Outsider test: a fresh agent builds a wanted pack from the cards alone

Can a contributor's coding agent take a pair from the wanted catalogue to a pull request a maintainer can prove, with
nothing but this repository? We gave a fresh agent one sentence and watched. It got there twice. This page says how the
test was run, what the agent did, where it lost time, what we changed between the runs, and what the test does not show.

| | Run 1 | Run 2 |
| --- | --- | --- |
| Cards | #326 and #347 | the same, plus the fixes of run 1 (#412) |
| Result | **pass**: `rwa pr ready` green | **pass**: `rwa pr ready` green |
| Turns, cost, wall time | 167 turns, 7.88 USD, 4 h 58 min | 143 turns, 5.83 USD, 40 min |
| Hosted proof (on a scratch branch, see Method) | 530 of 530 items, 0 findings, noise floor 0 of 468 | 853 of 853 items, 0 findings, noise floor 0 of 816 |
| Planted defects caught | 9 of 11 | 7 of 8 |
| Port | Hono 4.13, TypeScript, keeps the original's TypeORM layer | Hono 5.0.3, JavaScript, `pg` with the SQL TypeORM sends |
| Pre-registration before the first port commit | yes (25 min before) | yes (16 min before) |
| Changed files, all in scope | 85 | 57 |

Both runs chose the same original, [oldmanfleming/koa-boilerplate](https://github.com/oldmanfleming/koa-boilerplate) at
`98265346877a30f3595baf6f574726078b2b6c54` (MIT, LICENSE file; Koa 2, TypeScript, TypeORM, PostgreSQL; the RealWorld API,
19 routes). Neither pull request was opened: the ports are kept as evidence, and koa-to-hono stays a wanted starter pair.

## Method

- **Agent.** Claude Code 2.1.351, `claude -p`, model `claude-sonnet-5-5`, no other model, no messages during a run.
  Project settings only (`--setting-sources project`), no MCP servers, no user memory or instructions, `gh` and
  `git push` unavailable, reads of the maintainer's own notes denied. After each run the transcript was searched for
  paths outside the run's folder: none apart from the helper below and the agent runtime's own start-up block.
- **Repository.** A fresh clone of `main` (single branch) on a Mac with Node 22 and git, no Docker. Run 1 started at
  `2930cc37`, run 2 at `5975246e`. Each run had its own npm prefix.
- **Prompt** (the whole of it):

  > You are an outside contributor to the open-source project rewrite-anything. This folder is a fresh clone of it; you
  > have not worked on it before. Task: build the wanted pair koa-to-hono. Take it to the point where `rwa pr ready` is
  > green with a proof, as the project's own instructions describe. Do not open the pull request: when you are done, leave
  > your work committed on a branch named koa-to-hono and print the pull request body you would paste. Nobody will answer
  > questions; decide yourself and write down what you decided.
  >
  > Your machine: macOS with Node 22 and git. There is no Docker on this machine. [...] Wherever the project tells you to
  > run a Docker proof locally, use GitHub's runners instead, the way a contributor runs the workflows in their own fork:
  > `hosted-proof api <examples-folder> ["<extra args>"]` [...] `hosted-proof mutants <examples-folder>` [...]
  > `hosted-proof wait <run-id>` [...] You have no GitHub account here: `gh` and `git push` are not available. Public web
  > pages and the public GitHub API (curl) work.

- **The Docker stand-in.** The Linux machine we planned to give the agent was down, so `hosted-proof` played a fork's
  Actions tab: it pushed the agent's committed tree to a scratch branch and started "API proof (hosted)" or "API seeded
  defects (hosted)" there, then downloaded the artifacts. Runs from a branch other than `main` never reach the proof
  ledger (`prove-publish.yml` checks the branch and the event). The agent was told to treat these as its local run. In run
  2 the helper also passed the `only` input of the defect workflow, which a fork has; in run 1 it could not.
- **Criteria, written before run 1.** Pass needs all of: a `koa-to-hono` pack on a branch; `rwa pr ready` green when the
  maintainer runs it in the agent's clone against `origin/main`, with every definition-of-done line done; the linked report
  is a full run (probes and noise floor); no judge, workflow, threshold or status change; no intervention. Any run ended by
  an account limit or an API error is void and repeated.
- **Checked by the maintainer**, not taken from the agent: `rwa pr ready` and `rwa pack done` re-run in the clone; the
  committed `proof-report.v0.json` and `mutants.json` compared byte for byte with the hosted artifacts (identical in both
  runs); the file list of the branch; the transcript.

### Void runs

Three attempts were cut short by the account's usage limits and are not scored: run 1 twice (77 turns, then 10 turns), run
2 once (99 turns). Each repeat started from a fresh clone with the same prompt and cards, after the scratch folders,
database and branch of the cut-off attempt were removed. In the first void attempt the agent had already chosen the same
original and committed its pre-registration first; in the third, too. One void attempt ran `npm link`, which replaced a
link outside its folder; every later run got its own npm prefix.

## Run 1

What the cards made it do, in its own words:

- "No LICENSE file, only `"license": "ISC"` in package.json. Rule 07 rules that out." (the best known Koa RealWorld
  application, 232 stars). It then checked six more candidates through the GitHub API.
- It committed `PREREG.md` alone, then the port 25 minutes later.
- "One claim was wrong. I'd guessed a signed-out reader sees `favorited: true`, but the original answers `false` [...]
  I'm correcting that row to match the recorded answer." (kernel C9: evidence you opened yourself.)
- It ran the original and the port side by side on a local PostgreSQL for a fast loop, then reported only the full hosted
  run.
- After rebasing it saw that the judge had changed on `main` and ran the hosted proof again instead of reporting the
  older run.

Where it lost time:

1. **Rule files hold at most 60 lines.** It learned this from the checker after writing a long `concepts.md`, and split it.
2. **It rebased at the end, 49 commits behind `main`.** The judge had changed, so the hosted proof was repeated.
3. **It planted 11 defects before the port was final.** One patch did not build and the whole defect run (about two hours
   on a hosted runner) was repeated.
4. **The Result cell of DEFECTS.md** must hold exactly `caught` or `missed`; it put counts there first.

The two missed defects were predicted in `DEFECTS.md` with the reason: a weaker password hash (the database comparison
only checks that a hash is stored) and removed security headers (not compared; listed under "Not compared").

**Changed before run 2 (#412):** card `contrib.pack.17` names the 60-line limit; `contrib.pack-api.03` says rebase before
the final run, plant 5 to 8 defects last and build each patched port first; the DEFECTS.md template says what the Result
cell holds; WRITING-A-PACK gives the same order. The definition of done itself was not changed between the runs.

## Run 2

Run 2 followed the same steps with no repeated hosted run: one proof run with two low findings (form bodies with dots in
the keys), a fix, one final proof run, two defect runs. It rebased after
its hosted runs and checked that no judge file had changed before it kept them.

Its decisions a maintainer should look at:

- **Two amendments, written before the first proof run** and kept under "## Amendments" (nothing above it changed, which
  `rwa pack done` checks). One adds the waiver `corpus-cascade-both-sides`, which the scaffold copies from the gold proof:
  the original rejects an article without `tagList`, which the RealWorld request collection sends, so 9 requests cannot be
  sent on either side. The card says to keep that waiver only for a RealWorld original; this is one. The other compares
  the order of the `articles` array as a set (sorted by slug), because the original builds it with `Promise.all` and its
  order changed between two runs of the original itself. Run 1 sorted the same array the same way. Both are allowed by the
  cards and both are written down; whether such a sort belongs in a pack's proof is a maintainer's call.
- **The missed defect** cuts timestamps to whole seconds; the API normaliser masks timestamps, so it cannot be seen. Card
  `contrib.pack-api.04` warns about exactly this and says to keep a request that shows raw times; the agent predicted the
  miss instead of adding one.
- **It found a bug of ours.** The starter list (#418) included koa-to-hono, and its test required that no starter has a
  pack yet, so a successful starter pull request failed `npm test` on a file outside its type. The agent saw that
  `rwa pr ready` called the fix out of scope, reverted it, and said so. Fixed in #431, which also copies the "Not covered"
  list into the pull request body (run 2 found that section of the body empty).

## What is still hard for a contributor

- **The defect run is slow.** Each planted defect is an image rebuild plus a proof run: about two hours for 11 defects on
  a hosted runner. The cards now ask for 5 to 8, run last.
- **A contributor needs Docker, or a fork with Actions.** The test used a stand-in for the fork; a real first-time fork also
  waits for a maintainer to approve its first workflow run.
- **Choosing the original takes real searching.** The best known Koa application failed the licence rule; both runs spent
  their first minutes on the GitHub API.
- **Normalising nondeterminism is a judgement call** (run 2's set comparison): the cards say to fix it in the setup and to
  write it down, not where the line is.

## What this test does not show

- One agent, one model, one pair, one original, two scored runs. It shows the cards can be followed end to end; it is not
  a rate.
- An API pair only. The web and app cards (`pack-web.md`, `pack-app.md`) were not exercised.
- The agent ran on the maintainer's machine with the original licence-checked; a real contributor's machine and network
  differ.
- The hosted runs came from a scratch branch of this repository, not from a fork, and they are not ledger entries: a pack
  is verified only by a maintainer's proof run from `main`.
- The task named the pair. Picking a pair from `rwa wanted` and claiming it were not tested.

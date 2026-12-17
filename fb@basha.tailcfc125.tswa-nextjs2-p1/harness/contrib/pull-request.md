# Card: pull-request

How to write the pull request, for every type. Every contribution type ends here.

## contrib.pull-request.01 Title the change, not the tool
- when: type=pull-request, step=submit
- level: must
- check: review

Imperative, plain, what changed: "Add a Remix detector". No tool or model names and no disclosure line; the project asks for the run, not a label.
Do:    "Fix trailing-slash routes in express-to-fastify".
Don't: "AI-generated improvements".
Why:   the title becomes the changelog line and the commit.

## contrib.pull-request.02 Paste the body rwa pr ready prints
- when: type=pull-request, step=submit
- level: must
- check: rwa pr ready

Run `rwa pr ready` and use the body it prints: what and why in three lines, its own output, evidence links, what was not tested, the changelog fragment or `no-changelog: <reason>`.
Do:    fill each heading, keep the checklist of the template.
Don't: delete the "Not tested" heading because it is awkward.
Why:   reviewers trust a change that says what it did not check.

## contrib.pull-request.03 One concern, small diff
- when: type=pull-request, step=submit
- level: must
- check: rwa pr ready

One contribution type, one pack, one bug. Remove unrelated formatting before you push.
Do:    two pull requests for two fixes.
Don't: fold a refactor into a bug fix.
Why:   small pull requests are reviewed the same day.

## contrib.pull-request.04 Stop at maintainer-only steps
- when: type=pull-request, step=submit
- level: must
- check: review

Workflows, CODEOWNERS, releases, secrets and hosted proofs belong to maintainers. When a task needs one, stop and say so to the person.
Do:    "This needs a change to `.github/workflows/ci.yml`; a maintainer has to make it."
Don't: edit the workflow and hope review catches it.
Why:   kernel C7; those files can read secrets.

## contrib.pull-request.05 Wait for CI approval; do not retry
- when: type=pull-request, step=submit
- level: must
- check: review

A first-time contributor's CI run waits for a maintainer to approve it. Tell the person; do not push empty commits to restart it.
Do:    say "CI waits for a maintainer to approve the first run".
Don't: push again to trigger CI.
Why:   retries add noise and do not start the run.

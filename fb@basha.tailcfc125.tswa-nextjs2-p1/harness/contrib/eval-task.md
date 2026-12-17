# Card: eval-task

Add an eval or bench task. Paths and checks: type `eval-task` in `harness/contrib/types.yaml`. Then read
`harness/contrib/pull-request.md`.

## contrib.eval-task.01 Read an existing task
- when: type=eval-task, step=understand
- level: must
- check: review

Read `docs/rewrite-bench.md` and one task folder under `bench/tasks/` or `evals/`.
Do:    copy the layout of the nearest task.
Don't: invent a new task format.
Why:   the runners read one format.

## contrib.eval-task.02 Use a project-owned fixture
- when: type=eval-task, step=implement
- level: must
- check: review

The fixture is code this project owns or may publish, pinned at a commit, with behaviour a model is unlikely to have memorised.
Do:    a small service with one unusual rule.
Don't: a widely published sample app.
Why:   models may have seen published ports; the score would measure recall.

## contrib.eval-task.03 Score with scripts only
- when: type=eval-task, step=implement
- level: must
- check: npm test

A task passes on files, diffs and command output. No model takes part in scoring.
Do:    a hidden acceptance script that exits 0 or 1.
Don't: "ask a model whether the answer is good".
Why:   scores must be reproducible.

## contrib.eval-task.04 Never publish a result you did not run
- when: type=eval-task, step=implement
- level: must
- check: review

Results name the agent, its version, the model and the base commit. Baseline arms are recorded, not estimated.
Do:    commit the result file the runner wrote.
Don't: type a number into a results file.
Why:   kernel C6 and C11.

## contrib.eval-task.05 Run the checks
- when: type=eval-task, step=submit
- level: must
- check: rwa pr ready

Run `rwa docs check` and `npm test`, or `rwa pr ready`.
Do:    fix every TODO line.
Don't: skip the docs check for a task README.
Why:   task READMEs are contributor docs.

## Working on rewrite-anything

C1  Find your contribution type in the table below. Read its guide before you write code.
C2  Start from the scaffold command of your type. Do not hand-write what a scaffold creates.
C3  Before you open a pull request, run `rwa pr ready`. Fix every TODO line. Paste its output.
C4  One type per pull request. Touch only the paths of your type.
C5  Never change the judge to make something pass: comparators, default thresholds, scoring,
    built-in waivers, self-test fixtures. If you believe the judge is wrong, open a
    wrong-verdict issue with the run. That is a separate, labelled change.
C6  Never write proof results. Status comes from the ledger, which only the proof workflow
    writes. A pack you add is experimental.
C7  Never edit `.github/workflows/`, CODEOWNERS, release files or anything that reads a secret.
    If the task needs one of them, stop and tell the person a maintainer has to do it.
C8  Never edit another pack, or a generated file by hand (`plugins/`, `llms-full.txt`, this
    file, the marked blocks). Edit the source and run `rwa agents sync`.
C9  Every mapping or rule needs evidence you opened yourself. No evidence: leave it out.
C10 No new runtime dependency. No third-party code without its licence checked.
C11 Show the run: the pull request contains the command output that proves the change.

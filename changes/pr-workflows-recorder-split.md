---
type: fix
---
Pull request labels, the evidence comment and the `run-proof` label work again (also on fork pull requests): the workflows now use an unprivileged `pull_request` recorder plus a `workflow_run` half that runs default-branch code, instead of `pull_request_target`, which GitHub blocks on public repositories by default. A `run-proof` label counts only when added by someone with write, maintain or admin access.

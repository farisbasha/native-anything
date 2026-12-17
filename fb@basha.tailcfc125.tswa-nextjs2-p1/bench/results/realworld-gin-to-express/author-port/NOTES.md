# author-port: the benchmark author's own run (reference run, not an independent entry)

- Who: Claude Code (model claude-sonnet-5-5) working for the repository owner, in the same session that built the
  benchmark. It is not an independent agent and it saw the scorer, the task card and the hidden-suite generator
  (public in this repository). Round 0 uses the public seed `round-0-public`, so the hidden numbers below do not
  limit leakage; they only show that the machinery separates a port that fits the corpus from one that fits the service.
- Method: one port written from the Gin source (`submissions/realworld-gin-to-express/author-port/`, Express 5,
  in-memory state), one trial run of the visible suite, then this scored run. No fix was made after seeing the
  hidden result: the committed code is exactly the code that was scored.
- Usage: tokens and wall clock were not measured, so the entry shows "usage unreported".
- Result (first and only scored run): visible 100 (301 of 301 requests identical to the reference), hidden 94.8
  (273 of 305), total 96.9, gap 5.2.
- What the hidden suite found that the visible one did not: all 32 differing requests are one cause. Gin computes
  `author.following` with a GORM struct condition `FollowModel{FollowingID: author, FollowedByID: me}`; for an
  anonymous caller `me` is 0, GORM ignores zero-value fields, and the condition matches any follower of the author. So
  the reference reports `following: true` to anonymous readers once anybody follows the author. The port returns `false`.
  The visible corpus never reads an article or profile anonymously after a follow, so a port that matches the spec
  (and the visible corpus) passes while differing from the service. Whether that quirk is a bug to preserve is the
  task's call: the reference is the truth, so it counts.
- Reproduce: `rwa bench run realworld-gin-to-express --submission bench/submissions/realworld-gin-to-express/author-port --seed round-0-public --round round-0 --trust self-reported --keep-report` (Docker, Node 20+).

# Planted defects

The ten defects pre-registered in [PREREG.md](PREREG.md) (Planted defects), each put alone into a copy of the finished port and judged
by the proof named for it, on GitHub-hosted runners, 17 December 2026. One row per defect and proof: a defect named for both proofs
has two rows.

- API: [scripts/api-proof/mutants.mjs](../../../../scripts/api-proof/mutants.mjs) with the patch table
  [rig/mutants.json](../../../../examples/api-wordpress-to-nextjs/rig/mutants.json), run
  [50069500510](https://github.com/farisbasha/rewrite-anything/actions/runs/50069500510) (`--no-probes --noise-runs 0`). A control
  row comes first: the port unchanged, rebuilt and judged the same way, gave 0 findings, so a finding below is the defect.
- Web: the same patch on a branch of its own, judged by the hosted web proof (all 27 states at both viewports, the original captured
  twice), one run per defect. The unchanged port passed 54 of 54 in run
  [50065988011](https://github.com/farisbasha/rewrite-anything/actions/runs/50065988011).

"Caught" = the proof fails at least one address or state.

| Id | Defect | Proof | Named in PREREG.md | Run | Result | Seen as | Why missed |
|---|---|---|---|---|---|---|---|
| broken-permalink | posts linked as `/<slug>/` | API | facts: link targets | 50069500510 | caught | 205 findings | |
| missing-redirect | `/?p=<id>` answers 404, not 301 | API | status | 50069500510 | caught | 112 findings, 404 instead of 301 | |
| wrong-pagination | 9 posts per page instead of 10 | API | facts of `/page/2/` on | 50069500510 | caught | 43 findings (`/page/7/` answers 200, WordPress 404) | |
| wrong-pagination | the same | web | home-page-2, home-last-page | [50069507901](https://github.com/farisbasha/rewrite-anything/actions/runs/50069507901) | caught | 43 of 54 pass; home-page-2 and home-last-page fail at both viewports | |
| missing-category | Template: Comments loses its second category | API | facts of the post, archive, feed | 50069500510 | caught | 11 findings | |
| missing-category | the same | web | post-meta-footer | [50073954580](https://github.com/farisbasha/rewrite-anything/actions/runs/50073954580) | caught | 53 of 54 pass; post-comments fails on desktop (pixels, 1,081 px) | |
| changed-menu | two primary menu items swapped | API | facts: link order | 50069500510 | caught | 420 findings | |
| changed-menu | the same | web | menu-open, phone | [50074203756](https://github.com/farisbasha/rewrite-anything/actions/runs/50074203756) | caught | 28 of 54 pass; menu-open at both viewports, every desktop state | |
| missing-feed-item | the oldest item of `/feed/` dropped | API | feed body | 50069500510 | caught | 21 findings | |
| wrong-date-format | `Y-m-d` instead of `F j, Y` | API | facts: text | 50069500510 | caught | 275 findings | |
| wrong-date-format | the same | web | pixels, structure | [50079291997](https://github.com/farisbasha/rewrite-anything/actions/runs/50079291997) | caught | 41 of 54 pass | |
| lost-alt-text | `alt` emptied on images in a single view's content | API | facts: image alt | 50069500510 | caught | 15 findings | |
| lost-alt-text | the same | web | structure (an image's name is its alt) | [50080034951](https://github.com/farisbasha/rewrite-anything/actions/runs/50080034951) | missed | 54 of 54 pass | An empty `alt` draws nothing, so the pixels are the same; the structure check of this proof compares text frames by lines and reported no difference for the images in the captured first screens. The pre-registration expected the structure to name images by their alt; it did not here. The API proof catches it. |
| lost-alt-text | the same, a new run after the judge change [#459](https://github.com/farisbasha/rewrite-anything/pull/459) (image names compared, #306) | web | structure (an image's name is its alt) | [50096916182](https://github.com/farisbasha/rewrite-anything/actions/runs/50096916182) | caught | 52 of 54 pass; post-gallery fails at both viewports: image "canola" (and others) without a name in the port | |
| canonical-without-slash | canonical link without the slash | API | facts: head link | 50069500510 | caught | 84 findings | |
| feed-content-type | a feed served as `text/xml` | API | content type | 50069500510 | caught | 202 findings | |

The first run of lost-alt-text on the web proof (50080034951) is kept as it was: missed, because the structure check did not compare
image names then (#306). The judge was fixed for every web pack in #459 (stricter only, no committed verdict flips), and a new run with
it (50096916182) caught the defect; the unchanged port passes 54 of 54 with that judge (50096947871).

15 of 16 rows caught. Against the pass criterion of PREREG.md ("each caught by the check named"): with the judge of #459 all ten
defects are caught by every check named for them. missing-category was caught by the web proof on another state than the one named
(post-comments, the post itself, not post-meta-footer, which shows another post).

# How we keep ourselves honest

A proof is only worth something if the project is willing to see its own numbers go down. This page lists the times
that happened, what we changed, and what is still open. Every item links the pull request or issue where it happened,
so you can read the discussion and the runs yourself. Counts that change over time (how many migrations are verified
today) are not typed here: they are on the docs site's "What's verified" page, generated from the
[proof ledger](proof-ledger.md) on every build.

## 1. A stricter check turned 21 passing migrations red

**What changed.** Until 18 December 2026, an API proof compared status codes, bodies, database rows and a few headers.
[#502](https://github.com/farisbasha/rewrite-anything/pull/502) made it compare every response header that a browser, an
HTTP cache or an HTTP client acts on: caching (`Cache-Control`, `Expires`, `Vary`), CORS, browser protections
(`X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy` and others), the `charset` of the content type, and
cookies with their lifetimes. Headers with no behaviour (`Date`, `Server`, `ETag`, request ids) stay out. The list, with a
reason per header, is in `src/modes/api/compare/headers.ts`.

**What it found.** Before merging, every API proof was judged again with the new check (run
[50185308964](https://github.com/farisbasha/rewrite-anything/actions/runs/50185308964), a pull-request run, which does not
write the ledger). **21 of the 23 API packs proved at the time went from pass to fail.** None of it was noise: the original, run against
itself, showed no differing header. They were real differences a user could hit, for example:

- Flask ports did not send the CORS headers that `flask-cors` adds, which decide what a browser on another origin may read.
- Spring Boot ports did not send Spring Security's default `Cache-Control`, `Expires`, `Pragma` and `X-Frame-Options`.
- Django ports missed the headers Django's own middleware adds (`X-Frame-Options`, `Referrer-Policy`, `Vary`).
- Some ports and their originals disagreed on the `charset` parameter of JSON responses (express-to-hono, laravel-to-express).

The full table, pack by pack with the headers and request counts, is in the description of #502. Two packs kept passing
(express-to-axum and express-to-go), because their proof configuration already compared CORS headers. Our policy for a
stricter judge ([judge changes](policies/judge-changes.md), rules 4 and 5) is that it must list every pack it turns red,
and that a red verified pack gets an issue for its maintainers.

**What we did not do.** We did not loosen the check, add exceptions per pack, or keep the old verdicts. The ledger only
counts runs made from `main`, so each pack had to earn its status again with a new run.

## 2. Sixteen came back by fixing the ports, five did not

The ports were fixed one by one to send what their original sends, each fix written down as a rule in the pack
(`mappings/headers.md`): #584, #585, #592, #599, #600, #607, #611, #616, #624, #625, #627, #628, #631, #632, #633, #635 and
#647. One finding was the judge's fault, not the port's: an `Expires` date was measured differently when only one side
sent a `Date` header ([#612](https://github.com/farisbasha/rewrite-anything/issues/612), fixed in
[#645](https://github.com/farisbasha/rewrite-anything/pull/645)).

By the end of 18 December, **16 of the 21** had a new passing ledger run from `main` under the stricter check:
django-to-axum, django-to-express, django-to-fastapi, express-to-fastify, express-to-hono, express-to-nestjs,
flask-to-axum, flask-to-fastapi, laravel-to-axum, laravel-to-express, rails-to-axum, rails-to-express, spring-to-axum,
spring-to-go, spring-to-nestjs and symfony-to-laravel. The two Rails ports first recorded a failing ledger run, were demoted, and were
restored by the next passing one.

**The other five failed their new ledger runs and were experimental on 19 December 2026**
([#663](https://github.com/farisbasha/rewrite-anything/pull/663)): nextjs-api-to-express, nextjs-api-to-fastify,
nextjs-api-to-hono, nextjs-to-laravel and wordpress-to-nextjs. Their failing reports are the ones shown on their pages,
with a "Known difference" note. They stay experimental until the difference is fixed, not until it is explained.

**The last four, run again (19 December 2026).** Four verified surfaces still had a newest API ledger run made before #502:
express-to-axum and express-to-go (which passed the re-judge), and the API proofs of codeigniter-to-laravel and
gatsby-to-nextjs (proved the same morning, before the merge, and not part of the re-judge). All four were proved again from
`main` with the stricter check, and all four pass: express-to-axum 675 of 675
([50379298518](https://github.com/farisbasha/rewrite-anything/actions/runs/50379298518)), express-to-go 593 of 593
([50379320133](https://github.com/farisbasha/rewrite-anything/actions/runs/50379320133)), codeigniter-to-laravel 199 of 199
([50381955732](https://github.com/farisbasha/rewrite-anything/actions/runs/50381955732)) and gatsby-to-nextjs 103 of 103
([50381974833](https://github.com/farisbasha/rewrite-anything/actions/runs/50381974833)). The Express ports compare more items
than before (655 and 576 then) because the corpus gained 405 and 415 probes in #503. Since then, every verified API surface's
newest ledger run has been judged with the stricter header check.

## 3. Planted defects: a crash is not a catch

Most verified packs are also tested the other way round: we plant mistakes in the port on purpose, write down beforehand
which check should notice each one, and count how many the proof flags. A high number means the judge has teeth. Packs
with no scored list yet are named on the docs site's "What's verified" page.

In December we found that the scoring could count a defect as "caught" when nothing was actually compared:

| Pull request | Platform | What went wrong | Now |
|---|---|---|---|
| [#646](https://github.com/farisbasha/rewrite-anything/pull/646) | Android | All 16 defect builds of one pack crashed at start; the screenshot of the phone's launcher differed from the original, so every defect came out "caught". | A run where either side was not on screen scores **error**, never caught. |
| [#648](https://github.com/farisbasha/rewrite-anything/pull/648) | iOS | When a defect build crashed, the script scored the previous screen capture (of the clean port or another defect). | No new capture means no result: **error**. |
| [#649](https://github.com/farisbasha/rewrite-anything/pull/649) | Android | The defect switch was a file the build did not track, so all 16 "defect" builds were the faithful port; 3 were scored "caught" on differences the faithful port has too. | If a defect build has the same content as the faithful build, it scores **error** ("defect not in the build"). |
| [#650](https://github.com/farisbasha/rewrite-anything/pull/650) | Web | A page that never loaded (an error page, a failed build) counted as a caught defect. | A state with no rendered content is "not captured", and its row is **error**, left out of the judged count. |

An error fails the scoring step. It is neither caught nor missed, and the result reads "N of M judged defects caught",
with the errors counted next to it.

**What it cost.** #650 checked the committed web defect tables against the logs of the runs they cite. cra-to-vite had
published **10 of 15** caught; five of those rows had judged no page (three sign-in defects whose pages were never captured,
one where the capture server crashed, one whose build failed). Rescored, it is **5 of 10 judged defects caught**, with 5
errors. The old rows are kept next to the new section, so the change is visible. The other web tables it could check from
logs did not change. After the capture server was fixed (#665), a re-run (run 50371037777) scored `public-url-left` missed, as
pre-registered, and `relative-base` error (its nested addresses draw a blank page; #696 counts such a page as caught when the clean
control rendered it): **4 of 10 judged defects caught**, 5 errors. The run after #696 (50400053056) rendered those nested pages,
so `relative-base` seemed to pass every check there: in fact its pages were blank and the runner's own viewport step dropped
`blank` (fixed in #746). The run after that fix (50423255327) scores it caught: **5 of 11 judged defects caught**, 4 errors.

**Limits we know of.** #648 and #650 were tested with unit tests, not yet with a hosted defect run. Three web tables
(vue2-to-vue3, angularjs-to-react, jquery-to-react) cite no run id, so #650 could not check them. A blank page that still
renders some elements (an error message drawn by the application itself) is not detected by the #650 rule.

## 4. When the original varies

Sometimes the original application does not land in the same state every time. It is tempting to drop the check that
fails. [#470](https://github.com/farisbasha/rewrite-anything/pull/470) wrote down the only way a check may be left out,
the same for every pack: run the original alone at least 5 times in each appearance, publish that data in a dated
amendment to the pre-registration **before** leaving the check out, and say it in the result ("N of N judgeable
checkpoints, K excluded because the original varies"). A check is never left out because the port failed it, or because
the original's behaviour looks like a bug. The rule in plain words: [proof rules](proof-rules.md#when-the-original-varies-the-only-way-a-check-is-left-out).

Its first use was the Minimal-Todo edit-date checkpoint 04 of android-views-to-compose (amendment 4,
[#471](https://github.com/farisbasha/rewrite-anything/pull/471)): the original landed without the system-bar inset in
2 of 4 light runs and 2 of 5 dark runs. The light set has 4 runs, one fewer than the rule now asks for. The checkpoint
is still captured on every run; it is just not counted either way.

## 5. Illustrations are labelled, proofs are real

Posters are what most people see first, so they follow one rule ([brand notes](BRAND.md)): a poster that shows an
invented application is labelled **"Illustration"** and only carries totals from the ledger, never one run's result. A
**proof poster** shows a real application's capture from a real ledger run, the original on the left half and the port
on the right, with that run's numbers read from its ledger entry by the poster build and its run id printed on it
([#527](https://github.com/farisbasha/rewrite-anything/pull/527)). A proof poster is never labelled "Illustration", and an
illustration never shows a run's numbers.

## 6. Known differences: written up, still counted

Some differences come from the frameworks themselves, and no faithful port can remove them. We write them up, we do not
hide them, and the judge still counts them, so the pack stays experimental while they fail:

- **`Vary` on every Next.js App Router response**
  ([#638](https://github.com/farisbasha/rewrite-anything/issues/638), open). Next.js adds
  `Vary: rsc, next-router-state-tree, ...` to every App Router response, API route handlers included. Caches act on it,
  so the judge compares it and makes no exception for a header the framework imposes. It is the main reason
  nextjs-pages-to-app-router and the Next.js API packs are experimental (the first also has one web state open).
- **Text width between React Native 0.63 and 0.88**
  ([#639](https://github.com/farisbasha/rewrite-anything/issues/639), open, undecided). The old engine rounds each glyph's
  width to a whole pixel, the new one does not, so every text element of the react-native-to-expo port is 1 to 2 dp
  wider or narrower. Whether the judge should allow for a documented change of text engine is a policy question for the
  maintainers. Until it is decided, the proof stays red at the default thresholds.

A pack writes a known difference in its `proof/README.md` under a `## Known difference: ...` heading, and the site shows it
on the pack's page ([writing a pack](packs/WRITING-A-PACK.md#7-prove-it-when-you-can)).

## Check it yourself

```bash
node dist/src/cli.js ledger pull               # copy the ledger into ./proofs
node dist/src/cli.js ledger show rails-to-axum # every run of one pack: the failing one and the pass that restored it
node dist/src/cli.js pack check --all          # every status today, with the reason when a pack is not verified
```

Found something we should have caught? Open a wrong-verdict issue with the run. A judge change that makes a verdict
stricter needs the list of packs it turns red; one that makes it looser needs an RFC.

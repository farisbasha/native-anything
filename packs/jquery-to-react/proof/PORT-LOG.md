# Port log: jquery-to-react

Written while preparing the pre-registration and, later, during the port. The first entries came before any port file.

## What I read

- This repository: LANE-RULES, docs/web-proofs.md, docs/packs/WRITING-A-PACK.md, the pack cards in harness/contrib/pack/, the
  angularjs-to-react and vue-to-react packs and their proof folders, packs/wanted.yaml (jquery-to-react), the web capture driver
  (src/modes/app/drivers/web/capture.ts and flow.ts) and #328.
- The original at fc2b91ef: every file of public/ (5 pages, app.js, index.js, single.js, dashboard.js, the CSS), db.json, the
  README; then its DOM and screenshots in all 18 states of the flow, twice, at both viewports.
- Upstream: the jQuery API pages for `.on`, `.val`, `.fadeIn` and `jQuery.ajax`; json-server's REST routes; Bootstrap 4 carousel.

## Log

1. First choice was a one-page inventory application with DataTables and Bootstrap modals. It was dropped because it is themed as a
   real clothing brand's system, and proofs store and publish captures. This job board was chosen instead: `$.ajax` against a REST
   API is the most common jQuery pattern. It has no modal, so `modal.*` stays docs only.
2. The upstream `db.json` names real companies. The mock serves our own invented fixtures in json-server's shapes.
3. The Signin button's handler sets `location.href` after a request; the capture failed with "Inspected target navigated or closed".
   #328 (another lane) made clicks follow a page load; #365 adds Enter and the reseed.
4. The dashboard sends a visitor with no stored user to signin.html while it loads; that one state stopped the capture of every state
   at that viewport. #365 makes `goto` settle through it.
5. Under the frozen clock, the dashboard's `fadeIn` and `fadeOut` never end: the table stays and the create form is invisible. Added
   the opt-in `"clock": "running"` (#365); with it the original captures what a person sees, 0 px between two runs.
6. json-server keeps what the flow writes; a second capture run would start from the first one's jobs. The mock resets on
   `POST /__reset`, `reset.sh` calls it before every run, and the writing states come last in the flow.
7. Sign-in and sign-up report errors with `alert()`: a flow cannot read them. The browser's required-field message is what shows.
8. The update form "selects" the stored job type by renaming the selected option (`$('#job_type_u option:selected').text(...)`).
9. The create and update forms send the selected option's text, not its value.
10. The home carousel shows three photographs of a person. Proof artifacts must not hold them: both builds replace them with
    pinned neutral pictures of the same size and format (placeholders/), so layout is still compared and the photos are not.

11. Port written whole before any comparison (pre-registration). The detail page's `<p><h6>Label</h6>value</p>` is parsed into an
    empty `<p>`, the heading, the text and another empty `<p>` (DOM dump of the original): the port renders that.
12. The nav's `<img src="" alt="">`: React 19 drops the empty `src`; the page looks the same.
13. Each page's markup sits in `<body>`: the port renders into `document.body`, with no wrapper element.
14. jQuery's `fadeIn` on a shown element does nothing; the first version of the port's fade animated the shown table to `display:
    block`. Fixed before the first run (no run had been made).
15. The sign-up's GET sends `data: userName`, which jQuery appends to the query: `/users?userName=kemi&kemi`. Kept.
16. The templates put API text into HTML strings; the port renders text (React escapes it). Not visible with the fixtures.
17. First complete run: 36 of 36 at 0 px, no console error. Nothing fixed after it.
18. The element tree holds no select's shown text: the renamed option in `edit-open` is checked by pixels only.
19. First planted-defect run: `option-value-sent` came out "caught" because its state, `edit-done`, was captured alone, without the
    job that `create-done` writes before it in the flow; the original's capture has that job. The catch was the missing row, not the
    defect. Every defect now replays the writing states that precede its state, in flow order, and the control row covers that path.

20. Hosted preview (run 50036061205, ubuntu, judge and port at the pull request): 33 of 36. Three phone states failed by 1, 2 and 44 px:
    `signin`, `signup`, `signin-empty-submit`, all in the anti-aliased text of the submit button, with identical boxes; the original's
    own noise there was 0 px, and the same states were 0 px on macOS. The DOMs differed only in whitespace-only text nodes (the original
    has them around every element, the port had them only between inline elements), `src=""` and how the transform is written.
    Hypothesis: the whitespace nodes. Change (one): the sign-in and sign-up forms now carry the original's whitespace nodes exactly.
    Result: hosted run 50041615288, the same three states, the same 2, 44 and 1 px. Hypothesis refuted; the change is kept (it only makes
    the DOM closer to the original's).
21. Reproduced on Linux (Debian Chromium 156 in Docker on the fb box): original against itself 0 px, port 2 and 5 px. Bisected with
    variants of the original's sign-in page: without its scripts 0 px, with `<img alt="">` 0 px, with the transform written as React
    writes it 0 px, and **the port's own rendered DOM saved as static HTML 0 px**. The DOM is the same; what differs is that the port
    builds it with a script after load. Change: sign-in and sign-up are rendered into their HTML at build time (`renderToString`,
    `scripts/prerender.mjs`) and hydrated. Linux: 0 px in both runs; macOS: the 5 sign-in and sign-up states 0 px, no console error. Hosted preview 50046629128:
    36 of 36.
22. The first ledger run recorded as the first application (run 50076864470, after #435): 35 of 36, `signup` at phone size off by
    sub-pixel anti-aliasing in the "Signup" label. Same port tree, Chrome 159.0.8154.58 and runner image as the 36 of 36 run
    50051469800; the two builds' output is byte for byte the same, the original's captures are the same in both runs, the port's
    element trees are the same; only the port's label pixels changed, and they are the same in both of the run's own port captures.
    So the port's pixels depended on the machine it was captured on, and **the 36 of 36 runs passed partly by luck**.
23. Cause, found with a MutationObserver in the run's own built page: while hydrating, React sets `type` and `name` on every input,
    and `value` on the submit input, again, to the same strings (`INPUT@value=Signup old=Signup`). The browser lays out and repaints
    those controls after the page has been drawn; when that lands after the first paint, the label is anti-aliased differently. Fix:
    the inputs of the two hydrated pages are rendered with `type`, `name` and `value` only on the server (`StaticInput` in
    `src/mount.tsx`); the client render leaves them out, so hydration writes nothing. The same probe on the new build: no attribute
    written on sign-in or sign-up (only the parser's whitespace after `</body>`, which draws nothing).

## Turned into rules

- dom.12: from entries 3 and 4
- dom.13: from entry 5
- ajax.06: from entry 2
- pre-port.05: from entry 6
- dom.11: from entry 7
- dom.14: from entry 8
- dom.15: from entry 9
- pre-port.07: from entry 10
- dom.16: from entry 11
- dom.17: from entry 12
- dom.18: from entry 13
- dom.13: from entry 14
- ajax.08: from entry 15
- dom.19: from entry 16
- dom.14: from entry 18
- done-when.05: from entry 19
- dom.20: from entries 20 and 21
- dom.24: from entries 22 and 23

## Not turned into rules

- Entry 1: the choice of this application, not a rule of the pair.
- Entry 17: a result, not a rule.

---
when: phase=prove|fix, mode=web
level: should
check: review
evidence: packs/angular-to-react/proof/README.md
---
# What the check sees

`rwa web compare` reads text, controls (accessible name and role), reading order, frames and colours; `--pixel` reads the
screenshots. These Angular habits changed one of those, or would have, and had to be reproduced. Each row was found while
porting the Conduit sample; the proof README says how each one was measured and which are only read from the original's output.

| id | Angular habit | What the port must do | How it shows |
|---|---|---|---|
| check.01 | The compiler (`preserveWhitespaces: false`) drops whitespace-only text nodes and collapses a run of whitespace to ONE space, but keeps that space at both ends of a text that has words: `<a> Home </a>` is the text `" Home "`. | Write the same text with its spaces: `{' Home '}`, `{` ${tag} `}`. The same for a label after an icon (`<i></i> Unfavorite Article`). | Both pixel runs. Dropping one leading space after the icon is reported by the default replica and the strict one and missed by the structural check (seeded defect `whitespace-lost`) |
| check.02 | **One text node per run of text, interpolations included.** `({{ n }})` is the node `"(0)"`; `{{ a }} {{ b }}` is one node. | A template string: `{`(${n})`}`. JSX makes a node for every `{expression}`. | Strict replica only (seeded defect `text-node-split-counter`). Same rule as Vue: [vue-to-react check.06](../../vue-to-react/mappings/what-the-check-sees.md) |
| check.03 | `&nbsp;` in a template is a character, not a space (`<i class="ion-gear-a"></i>&nbsp;Settings`, the follow button's ` &nbsp; Follow name `). | ` ` inside the template string: ``{` Settings`}``. A plain space collapses against the icon. | Both pixel runs, not the structural check (seeded defect `nbsp-dropped`) |
| check.04 | Every component renders inside its own host element (`<app-article-list>`, `<app-favorite-button class="pull-xs-right">`). Unknown elements are inline boxes, and a class or a float on the host belongs to the layout. | Render the same custom element tags in JSX (React 19 passes `className` on as `class`; declare the tags for TypeScript, `src/env.d.ts` of the example). Render `<app-root>` as the mount node, not a `div`. | The element tree keeps the host chain, so the structure and the pixels have the same boxes to compare. The port keeps them everywhere; no run measured what dropping them would do |
| check.05 | `routerLinkActive="active"` adds a class and sets **no** `aria-current`. Without the option the link has no class at all (the signed-out `Home` link). | A plain `Link` with a computed class (`active` when the URL starts with the link, or equals it with `exact`). react-router's `NavLink` also sets `aria-current="page"`, which the original does not have. | Read from the original's DOM; the port does not use `NavLink`, so no run measured the alternative |
| check.06 | `[ngClass]="{ a: x, b: !x }"` appends to the static `class`: `btn btn-sm` becomes `btn btn-sm btn-primary`; `disabled` is added while a request runs. | Build the class string in the same order. | Class order is not read by the check, but the selectors of the sample's stylesheet are, so a missing class shows as a colour or border difference (seeded defect `active-class-dropped`) |
| check.07 | `@if` and `@for` leave comment nodes in the DOM, nothing else. `[hidden]="x"` renders the `hidden` attribute and keeps the node (`Loading tags...`, the empty-tags message, the tag tab of the home page). | `hidden={x}` on the same element; do not drop the node. | Not measured: `missing` or `extra` findings |
| check.08 | `{{ date \| date: 'longDate' }}` | `new Date(iso).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })`: the driver fixes the locale and the time zone for both sides. | The dates of the `article`, `profile` and `home` states match at 0 px ("November 1, 2020") |
| check.09 | `provideAppInitializer` holds the first render back until the stored token has been checked (`GET /user`); with no token it resolves at once. | Render nothing until the auth state is known, then render the page. | Not measured: a signed-in state captured before the user arrives would show the signed-out header |
| check.10 | The submit button is `[disabled]="!authForm.valid"`: disabled at first paint of `login` and `register`. | `disabled={!valid}` with controlled inputs; the capture driver types through the native value setter and an `input` event, which both Angular's default value accessor and React's controlled inputs handle. | The disabled button of the `login` and `register` states matches at 0 px; the signed-in states prove the typing path |
| check.11 | `<base href="/">` and relative asset URLs (`assets/conduit-logo.svg`, `styles.css`). | Keep `<base href="/">` and the same relative URLs; copy `realworld/assets/theme/styles.css` and `realworld/assets/media/*.svg` unchanged (a pack may not store a third-party logo: the example fetches `conduit-logo.svg` from the pinned commit during the build and checks its hash). | Not measured: an image path without `<base>` breaks on nested routes such as `/profile/name/favorites` |
| check.12 | The sample has no `**` route: an unknown URL shows the header and the footer only. | Do not invent a not-found page. The sample has no not-found state, so the flow has none. | Not measured: a state that exists only in the port |
| check.13 | Third-party fonts and icons: `ng build` inlines the Google Fonts CSS into `index.html` at build time (font files stay on `fonts.gstatic.com`); the icon CSS stays a `<link>`. | Keep the same two `<link>` tags in the port's `index.html`. Both builds then ask the same hosts for the same files on the same runner. | A late font makes the original differ from itself: the gate retries a noisy pair and the pixel budget is the noise floor |

## Not covered

Scrolling below the first viewport, hover and focus styles, animations (switched off for capture), form validation messages,
behaviour after the first load (favourite, follow, comments, editing, the Angular app's retry of an unavailable API), dark mode,
Safari and Firefox, server rendering. Test those another way and say so in the report.

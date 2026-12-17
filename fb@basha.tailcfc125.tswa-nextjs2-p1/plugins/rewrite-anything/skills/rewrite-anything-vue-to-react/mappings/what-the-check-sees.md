---
when: phase=prove|fix, mode=web
level: should
check: review
evidence: packs/vue-to-react/proof/README.md
---
# What the check sees

`rwa web compare` reads text, controls (accessible name and role), reading order, frames and colours; `--pixel` reads the
screenshots. These Vue habits changed one of those and had to be reproduced. Each row was found while porting the sample.

| id | Vue habit | What the port must do | How it shows |
|---|---|---|---|
| check.01 | A wrapper component sets `:aria-label="props.name"` on every link (the sample's `AppLink`). Callers that pass no `aria-label` get the **route name** as the accessible name ("register", "article", "profile"). | Keep the label in the React `AppLink` (default `aria-label={name}`). Do not "fix" it unless the task says so. | `text` or `role` findings on every link of a page |
| check.02 | `<RouterLink>` marks the current link with `aria-current="page"` and a class | Use `NavLink` with `end` | `active` tab style in the pixel run |
| check.03 | `javascript:` href on a pagination link | A real `href` (`#/`) with `preventDefault` in the click handler; React blocks `javascript:` URLs | The link role stays in the tree |
| check.04 | `<Suspense>` fallback text, then content | Show the same loading texts, or none; the check captures after the page settles | A state captured too early shows the loading text. Add a `wait` action if a request is slow |
| check.05 | Template whitespace: Vue condenses runs of whitespace between elements to one space; JSX drops whitespace that has a newline in it | Put `{' '}` or a literal space where the original shows a gap (`<i /> {title}`) | `text` finding or a 4 px shift in the pixel run |
| check.06 | **Text nodes keep their shape.** Vue turns `({{ count }})` into ONE text node `"(0)"` and a link written over three lines into `" sign up "` (the condensed spaces stay inside the node). JSX makes a separate node for each `{expression}` and trims the rest: `({count})` is three nodes, `<a>sign up</a> to` moves the space out of the link | Write the text as one template string that carries the same spaces: `{`(${count})`}`, `{' sign up '}`, `{' to add comments on this article. '}`; the same for a label with an expression (`{` ${label} Article `}`). The words are identical, so no text-based check notices | Chrome shapes each text node as its own run, so a split run places the glyphs after it a fraction of a pixel away (measured on the sample: the counter 0.5 px, the footer author link 0.25 px). Structure and the default replica pass; strict replica sees 4 px of antialiasing on each viewport. Found with `getBoundingClientRect` on every text node of both pages |
| check.07 | `v-for` over a number range (`v-for="n in 50"`) | `Array.from({ length: 50 }, (_, i) => i + 1)` | `missing` or `extra` findings |
| check.08 | Dates formatted with `toLocaleDateString()` | Same call; the driver fixes the locale and time zone | Same text on both sides |
| check.09 | Images from a remote host | Serve both from the same local mock | Pixel diffs in avatars |
| check.10 | Random ids and keys | Seed `Math.random` (the driver does); do not put random values in text | Unstable noise runs |

## Not covered

Scrolling below the first viewport, hover and focus styles, animations and transitions (switched off for capture), form
validation messages, behaviour after the first load (favourite, follow, comments, editing), dark mode, Safari and Firefox.
Test those another way and say so in the report.

## Seeded defect catch rates

Default structural and pixel thresholds miss a one-character text change and a lost space; the strict pixel budget (`--noise <a>,<b>`, 0 px for a clean original) catches both. See [proof](../proof/README.md).

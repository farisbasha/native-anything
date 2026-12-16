# Fourth sample: pre-registration (run once)

> **Amendment, 16 Dec 2026, before any port and before any native capture.** The first candidate below (hangman) was dropped after its *web* side was captured once (no port, no phone): the page is 409 dp wide on a 384 dp phone (it overflows), the keyboard starts at y = 791, below the first viewport, and the word letters are hidden by CSS, so the first viewport holds one text and nothing else. That cannot test the check, so it is replaced. The replacement is [mahito1594/todomvc-react-router-v7](https://github.com/mahito1594/todomvc-react-router-v7) pinned at `ad10150536a148c17f18a13c3e603c545a2fa600` (MIT, copyright 2025 Mahito Tanno; React 19, React Router 7 SPA mode, `localStorage`, TodoMVC CSS; text, checkboxes, a text input, filter buttons). It was one of the candidates listed in the third sample's pre-registration, so it is not a new idea. Checker state frozen for this run: the commit that carries this amendment. The drop of hangman is disclosed here because it was decided after looking at one web capture. **The TodoMVC run has not been done** (see GATE.md).

The rest of this file is the original text for hangman and is kept for the record.

Written 16 December 2026, **before the port exists and before any native (Android) capture**. The web original was only read (source) and its licence checked; it has not been captured.

Why a fourth sample: the first three are not independent tests any more (comparator corrections after sample 1; role capability model after samples 2 and the Next.js port; the third sample failed on two things the `uiautomator` tree cannot say). Since then the structural check gained an in-app tree source for the port (`rwa-rn-tree`, docs/rn-tree.md: nested text spans, link versus button, font sizes, declared colours). This run is the test of that change on an app nobody tuned anything on.

## Sample

- [pncsoares/hangman](https://github.com/pncsoares/hangman), pinned at `a9bee759452e4f06ae8dd452c8ce5c8cbb5e653e`, MIT (copyright 2022 Pedro Soares, licence file checked). Vite, React, TypeScript; dependencies: `react`, `react-dom` only. No backend, no router, no keys, no images; 237 lines of source.
- Chosen from a search for small MIT React + Vite apps (candidates looked at: this one, `malaamorsy/LearnLaTeX` (KaTeX and CodeMirror, not portable), `snowieedev/readme-builder` (Monaco, drag and drop, not portable)); picked for being the smallest complete app with real controls (26 letter buttons, a banner, a word). Chosen before any comparator result on it. It is a deliberately easy app: it has no nested bold spans and no links, so it tests the check on plain text, controls and state changes, not the span or link features.
- Original built with `npm ci && npm run build` on the Linux box, never on the owner's Mac.

## Method (same as the other samples)

- Web: `rwa web capture`, headless Chromium, mobile emulation 384 x 762 dp at 2.8125x, frozen clock, seeded `Math.random`, animations off, Chrome pointed at the phone's Roboto. The word is the first number the page draws; the seed fixes it, it is read once from the web run and committed as `src/seed.json`, and the port loads exactly that.
- Native: Expo SDK 58 in Expo Go on the Samsung SM-A226B (1080 x 2408, 450 dpi, Android 13, light mode, font scale 1.0), the in-app tree (`RWA_TREE=1`) with the screenshot from `adb`, `uiautomator` as the tree when the app does not answer. First viewport only.
- Check: `rwa web compare` with default tolerances (position 8 dp by edge, text size 15 %, control size 10 %, +4 dp, colour dE 14).

## States (first viewport only)

| State | How it is reached |
|---|---|
| start | page load |
| guesses | press two letters: one in the word, one not |
| lost | press six letters not in the word |
| won | press every letter of the word |

## Criteria (fixed now) and rules

GO only if ALL hold, in **one run**:

1. All four states PASS at the default tolerances, coverage >= 95 % per state, no waivers.
2. Web twice and Android twice: 0 unmatched items, tolerances not widened.
3. 0 findings of any kind on the faithful port beyond the info notes.

Rules:
- **Run once.** The port may be built and sanity-checked against the web side (tree and screenshot of the original) before the run. The first Android capture of the finished port is THE run; its result is the verdict. A failure is not retried with port fixes for the verdict (fixes may be made afterwards and reported separately as "after the run").
- **No comparator, adapter, driver or tolerance change** between this file and the verdict. If something looks like a checker fault it is reported with the evidence, not fixed in this run.
- Content the tree cannot observe (the CSS gallows drawing, painted boxes) is listed as unmeasured, not waived. The drawing is stand-in views in the port with the same frame.
- Not measured: iOS, Mobile Safari, scrolling, dark mode, keyboard input (the physical keys), animation.

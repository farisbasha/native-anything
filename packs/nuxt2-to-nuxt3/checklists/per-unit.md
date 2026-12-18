---
when: phase=port|fix, mode=web
level: should
check: review
evidence: https://github.com/nuxt/hackernews/blob/8b4413eb4388c3e0ac31cd53aa339084b604a9bd/store/index.js
---
# Per unit

- per-unit.01 Read the original page and everything it renders: its components, the store actions it dispatches and the server route they call.
- per-unit.02 Port the logic (filters, store actions, the server route's mapping and slicing), not only the look; keep the original's quirks (the Hacker News feed slices from `page * 10`).
- per-unit.03 Run the check for this unit and fix one cause per iteration.
- per-unit.04 Note every rule you used in `MAPPING.md`.
- per-unit.05 Keep each template and `<style>` as it is; change only what a rule names. Stylus may stay Stylus (Vite compiles it with the `stylus` package).
- per-unit.06 For every page, script a state that is reached by client navigation as well as a deep link: Nuxt runs data loading on the server for one and in the browser for the other, and a port can get either wrong alone.

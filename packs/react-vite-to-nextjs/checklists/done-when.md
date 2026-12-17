---
when: phase=prove|signoff, mode=web
level: must
check: G18
evidence: packs/react-vite-to-nextjs/proof/README.md
---
# Done when

A state is done when `rwa web compare` prints **PASS** for it on fresh captures of both sides at every viewport you promised, with
the default tolerances. Try `--pixel` first and report it separately.

- done-when.01 Noise floor measured: each side captured twice, `--noise` passed
- done-when.02 Seeded defects caught: a missing text, a wrong colour and a shifted block each make the compare fail
- done-when.03 No tolerance widened by hand and no ignore rule added to hide a difference
- done-when.04 Behaviour after the first paint (forms, guards, redirects, hydration) checked another way
- done-when.05 The report says what the export does not cover (pages created after the build, server rendering, `next start`)
- done-when.06 With a server: `pageChecks.console` on, and `pageChecks.withoutJavaScript` lists every state the server renders; one seeded browser-only fetch and one hydration mismatch were each caught

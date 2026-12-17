# Card: pack, proof kind web (pages in a browser)

For an original that runs in a browser. Guide: `docs/web-proofs.md`, "Add another pair". Example:
`packs/vue-to-react/examples/conduit/`.

## contrib.pack-web.01 Scaffold the proof folder
- when: type=pack, step=scaffold
- level: must
- check: node scripts/web-proof/check.mjs

Run `rwa new web-proof <id> <name>`. Pin the original's full commit in `build-original.sh`, serve data from `mock-api/`, list the states of PREREG.md in `flow.json` with the devices you pre-registered.
Do:    set a frozen clock and a seed in the flow.
Don't: read a live API or the network.
Why:   the hosted run is offline and must give the same pages twice.

## contrib.pack-web.02 Look at every capture of the original
- when: type=pack, step=prove
- level: must
- check: review

Open each screenshot of the original before you trust a match. A blank page, a spinner or the sign-in page on both sides matches and proves nothing. A cookie set "for one hour" from the frozen clock is already expired: set `now` in the flow file.
Do:    check that every state shows what PREREG.md says it shows.
Don't: count a state as covered because both sides are empty.
Why:   a missing state passes silently.

## contrib.pack-web.03 Known traps
- when: type=pack, step=implement
- level: should
- check: review

Tailwind 4 writes colours as `oklch()`: copy the hex the capture lists (`packs/react-web-to-expo/mappings/tailwind.md`, tw.06). Fonts and the browser build change pixels: compare captures of one run only. A server-rendered target needs `pageChecks` to show it renders on the server.
Do:    take sizes and colours from the capture, not from memory of the framework defaults.
Don't: mix captures of two runs or two browsers.
Why:   each of these gave a wrong result in an earlier pair.

## contrib.pack-web.04 Run to the end, then plant defects
- when: type=pack, step=prove
- level: must
- check: rwa pack done <id>

Run `gate.sh` until every state is judged by both comparators; report the failing ones too. Plant defects as `mutants.sh` in the conduit example does: a moved button, a wrong colour, a missing item, a changed text.
Do:    copy the result of each defect into DEFECTS.md.
Don't: rerun until a flaky state happens to pass.
Why:   a state that passes one run in three is a finding.

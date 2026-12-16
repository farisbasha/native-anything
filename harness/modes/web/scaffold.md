---
when: phase=scaffold, mode=web
---
# Web mode: scaffold

## web.scaffold.01 Copy the stylesheet and public folder unchanged
- level: should
- check: review

Copy the global CSS and `public/` as they are, and use the same bundler. Port types and plain modules (utils, API clients) unchanged where you can.

## web.scaffold.02 Point both builds at one data source
- level: must
- check: G9

Build the original and the port against the same mock API or seeded storage.
Do: one mock server started before both captures.
Don't: add your own randomness or clock; the driver freezes the clock and seeds `Math.random`.
Why: K7; any other data shows up as a pixel difference.

## web.scaffold.03 Capture the original twice for the noise floor
- level: must
- check: G5

Run `rwa web capture <built-dir> --flow flow.json --device <profile> --out out/<device>/orig`, then again into `out/<device>/orig-b`. Pass both with `--noise` when you compare.
Do: `--noise out/desktop-1280/orig,out/desktop-1280/orig-b`.
Don't: compare without `--noise`; the report then says the floor was not measured.
Why: a clean original gives a 0 px budget.

## web.scaffold.04 Open the screenshots of the original
- level: should
- check: review

Look at each captured state. A login wall, an error page or an empty list in the reference means the flow or the data is wrong.

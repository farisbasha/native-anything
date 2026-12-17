---
when: phase=plan|port|fix
evidence: packs/react-web-to-expo/mappings/layout-and-text.md
---
# React web: leaving (the original is a React web app)

What the browser and react-router give for free that a port drops unless you keep it. Pack rules come after these.

## keep.01 Keep row direction where CSS has a flex row
- level: must
- check: G16

A `display: flex` container is a row by default; a React Native `View` is a column.
Do: `flexDirection: 'row'` wherever the original's computed style is a row (packs/react-web-to-expo/mappings/layout-and-text.md).
Don't: port a `div` with `display: flex` as a bare `View`.

## keep.02 Keep inherited text styles
- level: must
- check: G16

CSS `color`, `font-family`, `font-size` and `line-height` inherit from any ancestor element. React Native text inherits
only from a parent `Text`.
Do: give every `Text` the computed font and colour of the original element, through one shared text component.
Don't: set the font on a wrapping `View` and expect its texts to take it.

## keep.03 Keep computed sizes, not units
- level: must
- check: G16

`rem`, `em`, `vw`, `clamp()` and a unitless `line-height` resolve in the browser: write the computed value as one number.
Do: `lineHeight: fontSize * 1.12` for `line-height: 1.12`.
Don't: guess a dp value from the CSS source.

## keep.04 Keep one screen per route path
- level: must
- check: G10

Keep one screen per original path; a layout route with children becomes a folder with a layout
(packs/react-web-to-expo/mappings/routing.md).
Do: `/:id/edit` becomes `app/[id]/edit.tsx`.
Don't: merge two original routes into one screen with a state switch.

## keep.05 Keep label widths
- level: should
- check: review

A `<label>` is as wide as its text; a React Native `Text` in a column stretches. Use `alignSelf: 'flex-start'`.

## keep.06 Keep the same clock, random numbers and storage
- level: should
- check: review

The web driver freezes `Date`, seeds `Math.random` and starts with empty `localStorage`. Match each in the port's test
build (packs/react-web-to-expo/mappings/determinism.md).

## keep.07 Keep the original's font
- level: should
- check: review

`system-ui` is a different face on each machine. Capture the web side with the phone's font, as the notes sample does.

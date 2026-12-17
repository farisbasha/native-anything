# Ninth sample: limits known before the run

Written with [the pre-registration](../../packs/react-web-to-expo/proof/admincore/PREREG.md), before the port. Kept from the porting agent.

- **Where the pack is silent for this application:** chart.js charts on a `<canvas>` (the web tree lists a canvas as an image; the pack has no rule
  for charts); the HashRouter (the port's routes are paths; every state starts at the login page, so no deep link is needed); `<dialog>` with
  `showModal()` (`form.11` and `stack.09` cover dialogs drawn as overlays, not the top layer itself); a font stack whose first faces are not loaded
  (the browser draws Arial's substitute); react-icons (Feather) as SVG; a table that scrolls sideways; checkboxes in a table header; an Arabic
  right-to-left mode (not in any state).
- **The check:** written by the lane that chose the sample, and changed three times since the eighth sample was registered (#476, #480, #475 is the pack);
  each change has tests written first and was judged against every recorded sample. The right-edge gap of the seventh sample is still open.
- **Not measured:** iOS, dark mode, the Arabic layout, behaviour beyond the scripted flows, charts as drawn (canvas), shadows, gradients, font family,
  animation, a release build.

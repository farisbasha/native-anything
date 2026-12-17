# Eighth sample: limits known before the run

Written with [the pre-registration](../../packs/react-web-to-expo/proof/grocery/PREREG.md), before the port. Kept from the porting agent: it says
where the pack is silent, and a rule added now would be written for this sample.

- **Where the pack is silent for this application:** a table inside a container that scrolls sideways (`overflow-x: auto`, the customers, products and
  bills tables are wider than 384 dp); gradient and striped page-header cards (`linear-gradient`, `repeating-linear-gradient`; `layout.06` only covers a
  body gradient); a backdrop blur (`backdrop-filter` on the dialog scrim at 6 px and on the floating header at 12 and 14 px; the check compares colours
  under the blur, the pack has no tested mapping); a second web font (Instrument Serif, regular and italic); emoji used as icons everywhere (Chrome on Linux
  and Android both draw Noto Color Emoji, not measured); `toLocaleString(undefined, ...)` money formatting (`determinism.07` covers dates, not numbers);
  `<input type="number">`; a fixed bottom-left toast stack; a hand-written SVG bar chart (reports).
- **Rules that apply and are new:** `form.10` (the sort and filter selects are sized by their options), `stack.09` (the dialogs), `a11y.07` (the active
  nav link), `pre-port.05` (the web window).
- **The check:** written by the lane that chose the sample. The right-edge gap of the seventh sample (an item that straddles the edge) is not fixed; no
  item of these states has its centre within 8 dp of the edge on the web side, but a port whose table columns are a few dp wider could still put one
  across it. Two states differ by up to 0.02 dp between the two web captures (a text width), far inside the floor.
- **Not measured:** iOS, dark mode, behaviour beyond the scripted flows (validation logic beyond the one message, navigation results, persistence),
  shadows, gradients as such, blur as such, font family, the dashboard (424 dp wide at this width, not a state), printing and CSV export, animation, a release build.

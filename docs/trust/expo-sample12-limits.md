# Twelfth sample: limits known before the run

Written with [the pre-registration](../../packs/react-web-to-expo/proof/staynest/PREREG.md), before the port. Kept from the porting agent.

- **Where the pack is silent for this application:** recharts (SVG charts, insights); a map drawn in SVG or CSS (map view); `crypto.subtle` password
  hashing (Hermes has no Web Crypto); a confetti effect after a booking (no state); `confirm()` (no state); toasts that a 3.2 s timeout removes (the
  check waits for them on both sides, so they are not compared).
- **The tenth sample's causes are in this application too** (same author and shell): the closed off-canvas sidebar (`a11y.10`), glyphs before labels
  in flex rows (`text.14`), a top bar with a badge (`stack.10`), selects (`form.13`). A pass or fail here says how well those rules carry over within one
  shell, not across applications.
- **The check:** written by the lane that chose the sample; changed since the eleventh registration by #756 (field names) and TYPE_PR (typing scroll).
  #758 (relation tolerance) is not in this judge. The right-edge gap is still open.
- **Not measured:** iOS, dark mode, behaviour beyond the scripted flows, charts as drawn, shadows, gradients, font family, animation, a release build.

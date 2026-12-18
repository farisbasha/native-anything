---
when: phase=port|fix|prove, mode=app
level: must
check: review
evidence: packs/react-web-to-expo/proof/gymlog/README.md
---
# Fidelity check: run it for every state before you prove

Read the web tree (`web-ref/<state>.tree.json`, or `node packs/react-web-to-expo/snippets/web-outline.mjs web-ref/<state>.tree.json`) next to your port. This is a reading step: the proof still decides.

- fidelity.01 Texts: every web text item has one `Text` with the same string in the port, and the port draws no string the web does not (a label for a placeholder, a title you added).
- fidelity.02 Structure: an item with `inlineRun` is one `Text` with nested `Text` spans; two texts without `spanOf` at different positions are two `Text` (`text.01` to `text.03`); a glyph before a label follows its parent's `display` (`text.14`).
- fidelity.03 Arrangement: for every `View` you wrote, its children sit as the web items do, in a row (same y) or in a stack (same x, rising y) (`stack.01` to `stack.03`).
- fidelity.04 Forms: each field has its visible label `Text` above it only when the web lists one, otherwise a placeholder and an accessibility label (`form.01` to `form.03`).
- fidelity.05 Controls: each button, link and field has the web's accessible name (`a11y.01` to `a11y.04`); screen-reader-only text is a label, not a `Text` (`a11y.06`); every state the web declares and only those (`a11y.09`); a closed menu the web only moves off screen is still mounted (`a11y.10`).
- fidelity.06 Position and size: the first and last item of the state are within 8 dp of the web's `rect`, and the top inset is applied (`pre-port.08`). When one is off, find the source value or platform rule that explains it; never paste the capture's number (SKILL.md, "No copying the answer").
- fidelity.07 Colours and weights: every text has the web's `fg` and weight; muted text uses the muted colour, headings are bold.
- fidelity.08 Write each mismatch you fixed as a row in `MAPPING.md`, with the rule id, before you capture on the phone.

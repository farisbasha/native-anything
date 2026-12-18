# Eleventh sample: limits known before the run

Written with [the pre-registration](../../packs/react-web-to-expo/proof/expenseflow/PREREG.md), before the port. Kept from the porting agent.

- **Where the pack is silent for this application:** recharts (SVG charts, in the analytics and dashboard states); a backdrop blur behind the dialogs
  (no tested mapping); an icon-rail sidebar whose link labels are not drawn at this width; `<select>` and `type="date"` fields inside dialogs
  (`form.10`, `form.12` cover widths only); a currency glyph (₹) in amounts.
- **The check:** written by the lane that chose the sample; changed since the tenth registration by #683 and #701 (short timeouts waited for on both
  sides; this application sets none that draws). The right-edge gap is still open.
- **Not measured:** iOS, dark mode, behaviour beyond the scripted flows, charts as drawn, shadows, gradients, font family, animation, a release build.

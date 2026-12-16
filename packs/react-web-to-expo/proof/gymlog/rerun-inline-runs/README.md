# Fifth sample, offline re-judgement (report only, not independent)

Written by lane expogate4 after the verdict run. The Android trees are the recorded ones of the run (`../run/and-a`, `and-b`); the web side is a new capture of the same build (gymlog-react `b729f336`, mock mode, Chromium 158, 384 x 762 dp, flow `../flow.json`) taken with the web driver of PR "inline runs": web twice (`web-a`, `web-b`). The checker is the one of that PR. Nothing was captured on the phone again.

`compare.txt` is the output of `rwa web compare web-a ../run/and-a --noise web-a,web-b --noise ../run/and-a,../run/and-b`: **2 of 5 states pass, coverage 100 % in all five, 0 `missing`, `text`, `color`, `relation`, `order` findings**. What is left is port geometry: the lessons header (Records and Lessons 10 dp left of the web), the exercise name and its muscle tag on one line where the web wraps them (the whole workout-detail state moves up 10 to 22 dp), and the workout card that the web wraps to two lines (86 dp) where the port has one (54 dp).

What changed in the reading of the verdict run (the NO-GO stands, it is the verdict of that run):

- The port was **not** "title and description joined in one Text". It nests (`<T><T bold>title</T><T muted> · description</T></T>`), which is what the web's inline run is. The failures came from the checker: a text with a comma ("Components, JSX and props", "· Thu, Feb 26") was never recognised as part of its link's name (the name drops ", ", the text kept it), and a `<label>` that wraps an input counted as inside the input (its element box holds the input), so the web's label texts were hidden and the port's were `extra`. Both are fixed; see docs/web-to-expo.md "Text structure".
- `relation` and `order` findings on form labels ("Name is beside Name") came from the label's element box covering the input; reading order and relations now use the text line boxes when both trees measure them.
- Not a checker problem, a port one: the name/tag wrap and the card wrap above (pack rules `stack.03`, `text.04`).

Test: `test/structural-gymlog-inline-runs.test.ts` pins these numbers.

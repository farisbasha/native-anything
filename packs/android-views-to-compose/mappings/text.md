---
when: phase=port|fix, mode=app, area=text
level: must
check: rwa prove
evidence: examples/minimal-todo-compose/PORT-LOG.md
---
# Android Views to Compose: text

A `TextView` and Compose `Text` use the same font and the same Android text engine underneath, but Compose lays a paragraph out with
its own line boxes and rounding. Where a screen must look the same as the original, draw every `TextView`, `EditText` text and `Button`
label with `snippets/ViewText.kt`, which builds a `StaticLayout` the way `TextView` does. Measured on Minimal-Todo (Support Library
23.1, targetSdk 23) against a Compose BOM 2024.12.01 port on the API 34 emulator, pixel_2 profile.

| id | Android Views | Compose | Why |
|---|---|---|---|
| text.01 | `android:textSize="12sp"` | `ViewText(sizeSp = 12f)`: `sp * density * fontScale`, not rounded | React Native rounds text size to whole pixels; a TextView does not. A rounded size moves every glyph |
| text.02 | the TextView paint | `TextPaint(ANTI_ALIAS_FLAG)` only | A TextView sets no subpixel or linear flag. Adding them (as the React Native pack must) widens a 12 sp line by 5 px (calibration run 49986332775) |
| text.03 | `includeFontPadding` (default true) | `includePad = true`; `false` where the XML says `includeFontPadding="false"` | The picker's header TextViews turn it off; the line box is then ascent to descent only |
| text.04 | `android:gravity="center_vertical"` in a taller view | vertical offset from the FINAL box height; no offset when the text is taller than the box | `TextView.getVerticalOffset`. The first draft computed it from the text's own height and drew every centred label at the top (PORT-LOG 6) |
| text.05 | `android:lines="2"` | height = n lines of the font even when the text has fewer | `lines` fixes the height; `maxLines` only caps it |
| text.06 | `maxLines` + `ellipsize="end"` | `StaticLayout.Builder.setMaxLines` + `TruncateAt.END` | the same ellipsis glyph and cut point as the original |
| text.07 | `android:fontFamily="sans-serif-medium"`, toolbar titles, `Widget.AppCompat` buttons | `Typeface.create("sans-serif-medium", NORMAL)` | Toolbar title and button text are medium weight in Material/AppCompat styles even with no `fontFamily` in the layout |
| text.08 | a library's own font asset (`TypefaceHelper.get(ctx, "Roboto-Medium")`) | copy the asset and `Typeface.createFromAsset` | The library draws its buttons with its bundled Roboto Medium, not the system one |
| text.09 | `textAllCaps` (Material buttons) | `allCaps = true` (uppercases the string) | The accessibility text stays as typed in the original only when the transformation method is used; check the frame label |
| text.10 | TextInputLayout floating label | 14 sp (`hintTextAppearance` -> `TextAppearance.AppCompat`) | Not 12 sp. Read the hint text appearance; the first draft guessed 12 and missed by 13 dp (PORT-LOG 2) |

## Known gap (calibrated, cause not found)

The original's TextViews drew some strings 1 to 3 % wider than any TextView in the port at the same glyph height: 12 sp +10 px on a
21-character line, 14 sp +4 px, a 20 sp medium title +6 px, while 16 and 18 sp matched. A real `android.widget.TextView` inside the port
draws exactly what `ViewText` draws, and the font file and paint flags are ruled out (PORT-LOG, "Open"). The difference belongs to the
original's process (targetSdk 23). Do not add letter spacing or a scale to hide it; report the screens it keeps under the line.

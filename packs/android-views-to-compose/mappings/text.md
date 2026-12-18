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
| text.01 | `android:textSize="12sp"` in XML or a style | `ViewText(sizeSp = 12f)`: `sp * density * fontScale` rounded to whole pixels | `TextView.java` reads the size with `getDimensionPixelSize` (31.5 px becomes 32). `setTextSize(12f)` in code does not round: `roundSize = false`. One half pixel made a 21-character line 10 px narrower |
| text.02 | the TextView paint | `TextPaint(ANTI_ALIAS_FLAG)` only | A TextView sets no subpixel or linear flag. Adding them (as the React Native pack must) widens a 12 sp line by 5 px (calibration run 49986332775) |
| text.03 | `includeFontPadding` (default true) | `includePad = true`; `false` where the XML says `includeFontPadding="false"` | The picker's header TextViews turn it off; the line box is then ascent to descent only |
| text.04 | `android:gravity="center_vertical"` in a taller view | vertical offset from the FINAL box height; no offset when the text is taller than the box | `TextView.getVerticalOffset`. The first draft computed it from the text's own height and drew every centred label at the top (PORT-LOG 6) |
| text.05 | `android:lines="2"` | height = n lines of the font even when the text has fewer | `lines` fixes the height; `maxLines` only caps it |
| text.06 | `maxLines` + `ellipsize="end"` | `StaticLayout.Builder.setMaxLines` + `TruncateAt.END` | the same ellipsis glyph and cut point as the original |
| text.07 | `android:fontFamily="sans-serif-medium"`, toolbar titles, `Widget.AppCompat` buttons | `Typeface.create("sans-serif-medium", NORMAL)` | Toolbar title and button text are medium weight in Material/AppCompat styles even with no `fontFamily` in the layout |
| text.08 | a library's own font asset (`TypefaceHelper.get(ctx, "Roboto-Medium")`) | copy the asset and `Typeface.createFromAsset` | The library draws its buttons with its bundled Roboto Medium, not the system one |
| text.09 | `textAllCaps` (Material buttons) | `allCaps = true` (uppercases the string) | The accessibility text stays as typed in the original only when the transformation method is used; check the frame label |
| text.11 | a focused `EditText`'s caret | `ViewText(caret = colorControlActivated)`: 2 dp, line top to line bottom, at max(0.5, horizontal - 0.5) px, visible when (uptime - focus time) % 1000 < 500 at draw time, redrawn every 500 ms only while the window has focus; the focus time restarts when the window gets focus back (a dialog closed) | `Editor.shouldRenderCursor`, `Blink` and `onWindowFocusChanged` -> `makeBlink`. A port without a caret, or with a free-running blink, is a real difference: the first never shows one, the second never lets the screen settle (PORT-LOG 21, 22) |
| text.12 | a TextView with no `textColor` | `textAppearanceSmall`: AppCompat textColorSecondary (`#8A000000` light, `#B3FFFFFF` dark) | not textColorPrimary: the About text failed in dark |
| text.10 | TextInputLayout floating label | 14 sp (`hintTextAppearance` -> `TextAppearance.AppCompat`) | Not 12 sp. Read the hint text appearance; the first draft guessed 12 and missed by 13 dp (PORT-LOG 2) |

## How the size rule was found

The first draft kept fractional sizes. 12, 14 and 20 sp text (31.5, 36.75 and 52.5 px) came out 1 to 3 % narrow; 16, 18 and 24 sp
(42, 47.25 and 63 px) matched, because only the first three round up. A calibration `TextView` sized with `setTextSize` in code had the same
error, which pointed away from the real cause for three runs. Calibrate with a view inflated from XML, as the original's are.
| text.13 | an `EditText` (scrollable) with bottom gravity whose text is taller than its box | offset = box - text height even when negative, clipped to the padding box | `TextView.bringTextIntoView` scrolls to the gravity edge; a plain TextView would start at the top padding instead (15 px off) |
| text.14 | `TextInputLayout` hints | drawn by the layout: x = EditText left + compound padding left; collapsed baseline at the top minus ascent; expanded hint baseline at the EditText's bottom minus its compound padding bottom | `CollapsingTextHelper` (design 23.1.0); a hint drawn as the EditText's own text sits one descent higher |


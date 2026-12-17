---
when: phase=port|fix, mode=app
level: should
check: review
evidence: packs/react-web-to-expo/examples/shiyi-expo/src/pages/HomePage.tsx
---
# Accessible names and roles

`a11y.08`: the check's own rule for `aria-pressed` and the ninth sample's [port log](../examples/admincore-expo/PORT-LOG.md). `a11y.07`: seventh sample, [run](../proof/taskify/run/README.md) (the menu state; the web tree has `states: { current: 'page' }`, the port's `selected: true`).

The compare reads controls by accessible name and role. On the web it computes the name like a browser
(aria-label, else the text of the element without `aria-hidden` parts; inline boxes join without a space,
block boundaries add one). On Android it reads the `content-desc` or text from `uiautomator`.

| id | Web | Expo | Why |
|---|---|---|---|
| a11y.01 | `<button>` | `Pressable` with `accessibilityRole="button"` | Without the role the node is not a control and the compare reports the control missing. |
| a11y.02 | Icon span with `aria-hidden="true"` inside a button | Set `accessibilityLabel` on the `Pressable` to the web's accessible name | React Native builds a Pressable's description from all child texts, joined with ", ", and `importantForAccessibility` on the icon does not remove it. The dump showed `☀, 每日练习, 10 道小题` for a web name of `每日练习 10 道小题`. |
| a11y.03 | `<h1>` | `Text` with `accessibilityRole="header"` | Android draws it as a plain `android.view.View` that still carries the text. The compare reads text from any class; headings themselves cannot be seen in `uiautomator`, so a lost header role is not detected. |
| a11y.04 | Option buttons whose text is split across spans (one span per digit) | `accessibilityLabel={option}` | The web name joins the spans (`30`); give the native control the same string. |
| a11y.05 | `aria-hidden` ruby or pinyin text | Keep it as visible `Text` | Hidden from assistive technology on the web, but drawn, so it must exist in the port. |
| a11y.06 | Screen-reader-only text (`sr-only`, clip, 1 px box, `font-size: 0`, moved off screen) | `accessibilityLabel` on the control or view it names; never a visible `Text` | The web driver marks it `visuallyHidden` and the compare checks it only against the accessibility labels of the port. Drawing it as text is an `extra` finding, leaving it out is a `missing` accessibility label. A label that names no control goes on a plain `View` with `accessible` (the in-app tree lists it as a label). |
| a11y.07 | The active link of a nav (`NavLink`, `aria-current="page"`) | No `accessibilityState` for it: draw the active look (colour, background) only | React Native has no "current" state, and `selected` is another state: the check reports `link "Dashboard" is not selected in the original, selected in the port` (seventh sample, menu). |
| a11y.08 | A toggle button with `aria-pressed` (a period switch, an option button) | `accessibilityState={{ selected: pressed }}` (`checked` for a switch-like control), set whether pressed or not | React Native has no "pressed" state; the check takes `selected` or `checked` for a pressed original and neither for an unpressed one (`src/modes/app/structural/look.ts`). Ninth sample: the port set no state on its option buttons, with nothing in the pack to say so (port log, "aria-pressed"). |

Check names with the compare output: a `text differs` finding on a control means the names differ.

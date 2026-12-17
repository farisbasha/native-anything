---
when: phase=port|fix, mode=app, area=forms
level: must
check: `rwa web compare` prints no `missing`, `extra` or `role` finding on the form
evidence: packs/react-web-to-expo/proof/gymlog/README.md
---
# Forms: labels, placeholders, accessible names

Evidence: fifth sample (gymlog), where the port drew "Name", "Notes", "Exercise" and "Muscle group" as texts the web page does not list, and the `<select>` could not be read. Rules `form.06` to `form.08` come from the sixth sample (guarita-log: seven unlabelled checkboxes, two placeholders, an input without a width; [trees](../proof/guarita-log/run/web-a), [log](../examples/guarita-log-expo/PORT-LOG.md) points 3, 6, 7); `form.07` also from the [`::placeholder`](https://developer.mozilla.org/en-US/docs/Web/CSS/::placeholder) and [`placeholderTextColor`](https://reactnative.dev/docs/textinput#placeholdertextcolor) references; `form.09` from the [constraint validation](https://developer.mozilla.org/en-US/docs/Web/HTML/Guides/Constraint_validation) reference (no sample has measured it yet).

| id | Web | Expo | Why |
|---|---|---|---|
| form.01 | `<label>Name <input></label>`: the label text is drawn above the input | A `Text` with the label string, then the `TextInput`, in a column; `accessibilityLabel` equal to the web's accessible name on the input | The text and the field are two things the web tree lists: a text and a textbox. |
| form.02 | `<input placeholder="Leg day">` with a label whose text is in the page | `TextInput placeholder="Leg day"` | The placeholder is drawn inside the field, not a text. The checker does not list it; do not add a `Text`. |
| form.03 | An input with only `aria-label` or a placeholder and no visible label | `TextInput` with `accessibilityLabel` and the placeholder; no `Text` | A visible `Text` the web does not draw is an `extra`. |
| form.04 | Value in an input (`value="2"`) | `TextInput defaultValue` with the same string | The tree keeps the value as the item's text. |
| form.05 | `<select>` or `<input type="date">` | A read-only `TextInput` or `Pressable` showing the current value, with the web's accessible name | The web draws the control's value; a native picker is not in the tree before it opens. Say in the report that the picker is unmeasured. |
| form.06 | `<input type="checkbox">` (or radio) and its text | `Pressable` with `accessibilityRole="checkbox"` (`"radio"`), `accessibilityState={{ checked }}`, the web's accessible name, and the box drawn as a `View` at the web's `rect` (Chrome's default is 13 x 13, border `#767676`, filled `#0075ff` with a white tick when checked); the text beside it is its own `Text` | React Native has no checkbox. An unlabelled web checkbox is listed with its `value`, so its name is `on`: copy what the tree says. `accessibilityState` is what carries ticked or not; a drawn tick alone is not seen. |
| form.07 | `placeholder` with `placeholder:text-gray-400`, `::placeholder { color }`, or no rule | `placeholder` with the same string and `placeholderTextColor` with the same colour, always set | The colour comes from `::placeholder`, not from the field's `color`. Read it with `getComputedStyle(el, '::placeholder').color`. Without a rule Chrome draws `#757575` and Tailwind 4 half of the text colour; Android draws its theme's hint colour, so an unset `placeholderTextColor` is a visible difference. |
| form.08 | An `<input>` without a width | Its `rect` width as a number | A web input has an intrinsic width (`size=20`) that depends on the font: 244 dp in guarita's capture. React Native's shrinks to its content or stretches. |
| form.09 | A validation message that appears after submit | A `Text` where the web puts it, shown by the same condition, with the same string; validate on the same event (submit, blur, change) | The message is a text of the state "after submit" and moves what is below it. `alert()` and the browser's own bubble are not in the page: use `Alert.alert` and list them as not compared. |

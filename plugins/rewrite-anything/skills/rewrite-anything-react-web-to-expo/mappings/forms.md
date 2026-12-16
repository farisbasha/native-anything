---
when: phase=port|fix, mode=app, area=forms
level: must
check: `rwa web compare` prints no `missing`, `extra` or `role` finding on the form
evidence: packs/react-web-to-expo/proof/gymlog/README.md
---
# Forms: labels, placeholders, accessible names

Evidence: fifth sample (gymlog), where the port drew "Name", "Notes", "Exercise" and "Muscle group" as texts the web page does not list, and the `<select>` could not be read.

| id | Web | Expo | Why |
|---|---|---|---|
| form.01 | `<label>Name <input></label>`: the label text is drawn above the input | A `Text` with the label string, then the `TextInput`, in a column; `accessibilityLabel` equal to the web's accessible name on the input | The text and the field are two things the web tree lists: a text and a textbox. |
| form.02 | `<input placeholder="Leg day">` with a label whose text is in the page | `TextInput placeholder="Leg day"` | The placeholder is drawn inside the field, not a text. The checker does not list it; do not add a `Text`. |
| form.03 | An input with only `aria-label` or a placeholder and no visible label | `TextInput` with `accessibilityLabel` and the placeholder; no `Text` | A visible `Text` the web does not draw is an `extra`. |
| form.04 | Value in an input (`value="2"`) | `TextInput defaultValue` with the same string | The tree keeps the value as the item's text. |
| form.05 | `<select>` or `<input type="date">` | A read-only `TextInput` or `Pressable` showing the current value, with the web's accessible name | The web draws the control's value; a native picker is not in the tree before it opens. Say in the report that the picker is unmeasured. |

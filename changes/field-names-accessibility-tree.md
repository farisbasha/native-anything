---
type: fix
---
Web to Expo check: a form field is named by its label or placeholder, never by its value, in the web driver, the in-app React Native walker and the comparison, as Chrome's accessibility tree names it. An unlabelled `<select>` ported as a field is no longer reported missing in the original and extra in the port. Pack rule `form.13` (port a select as an enabled `TextInput`, never `editable={false}`).

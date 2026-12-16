---
type: fix
---
Web to Expo check: sibling inline elements on the web (a bold title and a grey description in one block) are one text with spans, like a nested React Native `Text`; a text with a comma inside a link, and a label above an input, are no longer mistaken for part of the control. The pack has a rule for it (`text.01` to `text.06`).

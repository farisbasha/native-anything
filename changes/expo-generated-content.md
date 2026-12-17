---
type: fix
---
Web capture: CSS generated text (`::before`, `::after` literal strings) is part of an element's accessible name, its shown and own text and its look, as browsers compute accessible names; counters, `attr()`, quote marks and icon-font glyphs are left out. Evidence: docs/trust/expo-generated-content.md.

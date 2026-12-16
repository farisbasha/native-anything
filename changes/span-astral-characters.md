---
type: fix
---
Structural check: a text with an emoji or another character outside the basic plane no longer crashes the styled-run comparison (it indexed per code point but measured per UTF-16 unit).

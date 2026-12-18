---
type: fix
---
Structure check: a text pair is read the same way on both sides. When either element is interactive (its colour is sampled from the screenshot), the ink sampled on both sides is compared, not a declared colour against a sampled one; an `onclick` on one side only no longer fails identical pixels (#729).

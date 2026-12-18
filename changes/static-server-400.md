---
type: fix
---
Web capture: the static server answers 400 to a path that is not valid percent-encoding (a literal `%PUBLIC_URL%` left in a page) instead of stopping with `URIError` (#614).

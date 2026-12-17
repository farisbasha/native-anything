---
type: fix
---
`rwa report convert`: a config without flat colours (`flats` absent, shown as "auto") now gives a valid proof report (an empty `flats` list and a note that flats were detected per screen) instead of failing validation with "expected array, got string".

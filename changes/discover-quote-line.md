---
type: fix
---
`rwa validate` on discovery.json checks that each quote sits on its cited `line` (`quote-wrong-line`) and warns when `line` is missing (`quote-no-line`). The discover rule, kernel K8 and every stack playbook say to copy quotes from the file read, with path and line, never from an example.

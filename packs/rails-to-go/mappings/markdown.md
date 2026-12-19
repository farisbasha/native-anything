---
when: phase=port|fix, mode=api, area=render|markdown
level: should
check: G16
evidence: examples/api-rails-to-go/port/src/markdown.go
---
# The Markdown subset in Go

The subset itself (what is rendered and what is not) is [rails-to-express markdown](../../rails-to-express/mappings/markdown.md).

| id | Rails (and the JavaScript and Rust ports) | Go | Why |
|---|---|---|---|
| markdown.01 | inline code, strong, strikethrough and emphasis use a backreference or lookaround | small scanners that try the same start positions in the same order as a backtracking engine (leftmost start, lazy content, the same tests after the closing mark) | Go's `regexp` is RE2: no `\1`, no `(?=`, no `(?!`. Port the unit cases of the earlier ports first (`port/src/port_test.go`). |
| markdown.02 | `\s` and `trim` in the earlier ports are Unicode-aware | spell the Unicode White_Space set in the class (`ws` in markdown.go) and use `unicode.IsSpace` | Go's `\s` is ASCII only, so a full-width space would split a link or a mention differently. |

Calibrated: Go 1.26 regexp.

---
type: fix
---
Web driver: a `<select>` or `<textarea>` inside its `<label>` is named by the label's words only. Its options or content were part of the name, so a correct port was reported as missing that control (a false failure).

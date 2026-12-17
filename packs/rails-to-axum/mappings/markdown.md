---
when: phase=port|fix, mode=api, area=resources
level: should
check: review
evidence: examples/api-rails-to-axum/port/src/markdown.rs
---
# The Markdown subset in Rust

The renderer covers exactly the subset of `rails-to-express/markdown.*`: paragraphs, strong, emphasis, strikethrough,
inline code, links, bare URLs, mentions, floor links, fenced code without a language, allow-listed tags.

| id | Rails | Axum | Why |
|---|---|---|---|
| markdown.01 | Redcarpet and the html-pipeline filters | port the subset's patterns; use `fancy-regex` where they need lookaround or a backreference (code spans, emphasis), `regex` elsewhere | The `regex` crate has neither; a rewritten pattern renders some inputs differently. |
| markdown.02 | mentions are normalised to placeholders before Markdown and restored after | the same two passes, and inside `<pre>`/`<code>` only the name comes back | A login inside code must not become a link. |

Calibrated: fancy-regex 0.14, regex 1.

---
when: phase=port|fix, mode=api, area=resources
level: should
check: review
evidence: examples/api-rails-to-express/port/src/markdown.ts
---
# Markdown to HTML (Redcarpet, Rouge, html-pipeline)

| id | Rails | Express | Why |
|---|---|---|---|
| markdown.01 | Redcarpet with `hard_wrap`, `autolink`, `fenced_code_blocks`, `strikethrough` | A small renderer: paragraphs separated by one blank line, a single newline stays a newline, no `<br>`, `**strong**`, `*em*`, `~~del~~`, inline code, links, bare URLs | Paragraph spacing is `<p>a</p>\n\n<p>b</p>`. Compare the bytes, not the look. |
| markdown.02 | Custom `link` renderer | External links get `rel="nofollow" target="_blank"` and always a `title` attribute (empty when there is none) | Internal links have the title only. A bare URL is not given a `title`. |
| markdown.03 | `NormalizeMentionFilter` and `MentionFilter` | Replace `@login` by a placeholder before Markdown and by the anchor `<a href="/login" class="user-mention" title="@login"><i>@</i>login</a>` after it | Inside code the mention stays plain text. |
| markdown.04 | `FloorFilter` | `#12F` becomes `<a href="#reply12" class="at_floor" data-floor="12">#12F</a>` outside code | |
| markdown.05 | Blank body | `body_html` is `null` | The view helper answers nil, not an empty string. |
| markdown.06 | Features the port does not have: headings, lists, tables, block quotes, images, raw HTML, a language on a fenced block (Rouge token spans), CJK spacing (AutoCorrect), Twemoji, video embeds | Keep them out of the corpus and list them as not covered | A port that claims them without a proof would be a guess. The report cannot see what the corpus never sends. |

Evidence: [markdown.ts](../../../examples/api-rails-to-express/port/src/markdown.ts), [unit tests](../../../examples/api-rails-to-express/port/test/port.test.ts).

# Translations

English is the source. A translation is a copy of an English page in `docs/i18n/<lang>/`, one folder per
language (`es`, `pt-br`, `hi`, `zh-cn`, `ja`...; lowercase [BCP 47](https://www.rfc-editor.org/info/bcp47) tag).

## Rules

1. Start from the English page at the commit you read (the first page to translate is the five-minute quickstart,
   `site/src/content/docs/getting-started.md`; save yours as `docs/i18n/<lang>/getting-started.md`). Keep the
   front matter (translate only the `title` and `description` values) and put these two lines right after it:

   ```markdown
   <!-- translates: site/src/content/docs/getting-started.md @ <short commit sha> -->
   <!-- translator: your-github-handle -->
   ```

2. Translate the prose. Do not translate commands, file names, flags, JSON keys, error text or code blocks.
3. Keep every link working. Links that start with `/rewrite-anything/` point at the docs site and stay as they are. Links
   to files in this repository must be relative to your file; `node dist/src/cli.js docs check` must report no new problem.
4. Do not translate anything an agent reads as instructions (`SKILL.md`, `AGENTS.md`, `llms.txt`). An unreviewed
   translated prompt is an unreviewed prompt.
5. One language per pull request. A second native speaker's review is welcome and speeds up the merge.
6. When the English page changes, the translation is stale. Pull requests that change an English page do not have to
   update translations; open an issue or a follow-up pull request.

Questions: open a Discussion in Q&A.

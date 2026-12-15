# Translations

English is the source. A translation is a copy of an English page in `docs/i18n/<lang>/`, one folder per
language (`es`, `pt-br`, `hi`, `zh-cn`, `ja`...; lowercase [BCP 47](https://www.rfc-editor.org/info/bcp47) tag).

## Rules

1. Start from the English page at the commit you read. Put these two lines at the top of the translated file:

   ```markdown
   <!-- translates: docs/getting-started.md @ <short commit sha> -->
   <!-- translator: your-github-handle -->
   ```

2. Translate the prose. Do not translate commands, file names, flags, JSON keys, error text or code blocks.
3. Keep every link working. Links to files in this repository stay relative (they need one more `../` than the English
   page); `node dist/src/cli.js docs check` must report no new problem.
4. Do not translate anything an agent reads as instructions (`SKILL.md`, `AGENTS.md`, `llms.txt`). An unreviewed
   translated prompt is an unreviewed prompt.
5. One language per pull request. A second native speaker's review is welcome and speeds up the merge.
6. When the English page changes, the translation is stale. Pull requests that change an English page do not have to
   update translations; open an issue or a follow-up pull request.

Questions: open a Discussion in Q&A.

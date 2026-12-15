---
type: internal
---
`src/cli.ts` is now a small dispatcher over a command table (`src/commands/index.ts`), with help in `src/cli-help.ts` and flags in `src/cli-options.ts`. A new command is a new file plus one line in the table.

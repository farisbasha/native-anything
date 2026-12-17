# Port log: wordpress-to-nextjs (Theme Unit Test site)

Written while porting, entry by entry, as it happened. Times are UTC+5:30, 17 to 18 December 2026.

## What I read

- This pack's files: SKILL.md, mappings/addresses.md, the checklists, PREREG.md of this folder.
- The packs `react-vite-to-nextjs` (a Next.js port served by `next start`) and `laravel-to-express` (an API proof folder).
- The running original only through what it answers: the mirror of all 1,272 addresses (`mirror.mjs`) and the content export
  (`snippets/wp-export.php`). The theme's files (Twenty Twenty-One 2.9) as documentation of its markup.

## Log

- 1. Before the port, the pack was silent on randomness in the original: a `[gallery orderby="rand"]` and two terms with one name
  made the original differ from itself (PREREG.md, setup changes 4 and 5). Fixed in the setup, not in the port.
- 2. Before the port, the pack was silent on where WordPress can run while porting: the shared Linux box was overloaded by two
  rebuilds of the original. The export and a mirror of every answer now come from the hosted runner (`mirror.mjs`), so the port is
  written against files, without WordPress on the developer's machine.

## Turned into rules

- (filled when the entries repeat)

## Not turned into rules

- (filled at the end)

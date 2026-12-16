---
when: phase=port
---
# Phase 4: port (one unit)

Write the port of the unit `rwa next` named and add its rows to `.rewrite-anything/mapping.json`. Gates: G11 one unit in progress per claim, G12 every original file of the unit has a mapping row and its target exists.

## port.01 Claim the unit before you change a file
- level: must
- check: G11

Run `rwa claim <unit> --as <name>`. Run `rwa release <unit>` if you stop without a result.
Do: one claim per agent; a sub-agent claims its own unit.
Don't: edit files of a unit another agent has claimed.
Why: two agents on one unit overwrite each other's fixes.

## port.02 Read the whole unit in the original first
- level: should
- check: review

Read the unit's entry file and everything it uses: components, hooks, middleware, model hooks, formatters, constants. Port the data logic, not only the look.

## port.03 Add a mapping row for every original file
- level: must
- check: G12

Each row is `{unit, source, target, rules, note}`. Put the ids of the pack and playbook rules you applied in `rules`. A row with no rule id says `unverified` in `note`.
Do: `{"unit": "articles-read", "source": "routes/articles.js", "target": "src/routes/articles/read.ts", "rules": ["express-to-fastify/handlers.02"]}`.
Don't: cite a rule id you did not open with `rwa rules show <id>`.
Why: G12 resolves every id and counts unverified rows on the board.

## port.04 Keep names and statement order
- level: should
- check: review

Keep component, route, handler and field names. Keep the order of statements in a handler: it decides which error a bad request gets.

## port.05 Follow the rules in the step bundle
- level: should
- check: review

Apply the mode, playbook and pack rules `rwa next` printed. Read a rule listed by id only with `rwa rules show <id>`.

---
when: phase=fix
---
# Phase 6: fix (one unit, a loop)

Fix the findings of the last run, then go back to prove. Gates: G16 only a PASS run record marks a unit passed, G17 attempt budget (default 20 attempts), then the unit is `blocked`.

## fix.01 Fix the first finding only, then prove again
- level: must
- check: `rwa prove <unit>`

Fix one cause per run. Several findings with one cause count as one.
Do: fix the body-parser difference, run `rwa prove <unit>`, read the new list.
Don't: change five files for five findings and prove once.
Why: when the next run fails you know which change did it.

## fix.02 Find the cause in the original
- level: should
- check: review

Read the code in the original that produces the failing behaviour, and quote that line in the `note` of the mapping row you change.

## fix.03 Make the change in the port
- level: must
- check: G13, G14

Change files in the unit's `port_paths` or the plan's `shared_paths`. If the comparison itself is wrong, go through K4.
Do: change the port's handler to answer 404 like the original.
Don't: add the finding's path to an ignore list or the corpus.
Why: K4; the judge config is locked (G14).

## fix.04 Record what you learned as a local rule
- level: should
- check: `rwa rules add --run <id>` writes `.rewrite-anything/rules/<id>.md`

When a fix needed knowledge no rule in your bundle gave, write it as a local rule with the run that showed it. It becomes the draft of a pack rule.

## fix.05 Re-prove stale units
- level: must
- check: G18

A change to a shared path or the judge config makes passed units `stale`. Prove them again before new units.
Do: `rwa prove --all` after a change under `shared_paths`.
Don't: count a `stale` unit as passed.
Why: shared code fixed for one unit can break another.

## fix.06 Stop at the attempt budget
- level: must
- check: G17

After 20 attempts on one unit, or earlier when no finding moves, run `rwa block <unit> --reason "..."` with the finding ids left. K9 applies.
Do: `rwa block articles-read --reason "F-0031: Fastify has no equivalent for limit=0"`.
Don't: keep trying the same change.
Why: the person decides about a blocked unit.

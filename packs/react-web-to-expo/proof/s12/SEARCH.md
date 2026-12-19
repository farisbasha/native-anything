# Sample 12 search: criteria and ordering (written 19 Dec 2026 01:26Z, before the search ran)

Why a new search: the eleventh sample's search ([../expenseflow/SEARCH.md](../expenseflow/SEARCH.md)) took the last repository in its fixed
ordering that met requirements 1 to 8; every one after it failed a requirement. Its pool is used up.

**Requirements and ordering: unchanged** from the eighth and eleventh searches (requirements 1 to 9, the two rulings of the eighth, the
eleventh's `package.json` readings and install rule), with requirement 2 also rejecting every repository named in the eighth and eleventh
searches' tables and the originals of samples 1 to 11.

**Search: the same query form on 19 new topics** (none of the earlier 19):
planner, tracker, finance, fitness, employee, attendance, payroll, pos, restaurant, hotel, clinic, pharmacy, travel, quiz, flashcards, shop,
warehouse, timesheet, meal. Query: `react <topic> license:<mit|apache-2.0> fork:false archived:false size:<8000 pushed:>=2025-01-01`, sorted by
updated, 100 per page, a second page when there are more than 100 hits, run once; repositories already returned by the eleventh search's
queries are dropped (they were judged by its ordering). Pre-filter, stage 3 and hand checks as in the eleventh search
([`docs/trust/expo-sample11-search/`](../../../../docs/trust/expo-sample11-search/)). The first in the ordering that meets every requirement is taken.
The search is run by this lane (expogate7), which has read the earlier samples' records: not a held-out sample.

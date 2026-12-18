# Sample 11 search: criteria and ordering (written 18 Dec 2026 19:21Z, before any candidate was opened)

Why a new search: the eighth sample's fixed order ([../grocery/SEARCH.md](../grocery/SEARCH.md)) listed three repositories that met
requirements 1 to 8 (GroceryMart, AdminCore, FitPulse). All three have been used (samples 8, 9, 10), so the order has no next candidate.

**Criteria: unchanged.** Requirements 1 to 9 and the ordering are those of the eighth sample's search, word for word, with two additions
fixed now: requirement 2 also rejects every repository listed in the eighth sample's table (it was judged there), and requirement 9's
window is the emulator's app area (`--device android-emulator-34`, 384 x 808 dp), as for samples 8 to 10. The two rulings made after
the eighth search (a navigation drawer is not the dialog; a brand mark file in `public/` rejects) are part of the criteria now.
Added for the tenth sample's registration fault: the registered install command is `npm ci` when the repository has a lockfile at the pin,
`npm install` otherwise, decided from the pin before registration.

**Search: the same queries** (`react <topic> license:<mit|apache-2.0> fork:false archived:false size:<8000 pushed:>=2025-01-01`,
the same 19 topics, sorted by updated, 100 per page, a second page when there are more than 100 hits), run once, results as of the run.
Pre-filter on `package.json` as in the eighth search. Candidates that pass 1 to 3 are shallow-cloned (never installed or run before they are
chosen) and checked against 4 to 8 by reading the code, in the fixed ordering; the first that meets every requirement is taken.
The search is run by this lane (expogate7), which has read the earlier samples' records: disclosed, as for samples 9 and 10.

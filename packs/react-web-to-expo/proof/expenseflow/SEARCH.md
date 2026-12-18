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

The criteria above were committed as `9f0c3511` on branch `expogate7/s11-search` and pushed at 18 Dec 2026 19:21Z, before the search ran
(the branch was later rebased: the same text is the first commit of this folder's history).

## Rulings made while writing the scripts (after the criteria, before any candidate was opened)

The pre-filter reads only `package.json`; these readings of requirements 3 and 7 are in [`prefilter.py`](../../../../docs/trust/expo-sample11-search/prefilter.py):
- UI kit (7): `@mui/*`, `@material-ui/*`, `@chakra-ui/*`, `antd`, `@mantine/*`, `@nextui-org/*`, `@heroui/*`, `primereact`, `react-bootstrap`,
  `@headlessui/react`, `semantic-ui-react`, `@fluentui/*`, `rsuite`, `@blueprintjs/*`, `evergreen-ui`, `flowbite-react`, `daisyui`. Radix primitives
  (shadcn source) are allowed, as written.
- Animation library (7): `framer-motion`, `motion`, `gsap`, `react-spring`, `canvas-confetti`, `react-confetti`, `lottie-*`, `animejs`, `aos`,
  `react-transition-group`.
- Backend or storage that is not `localStorage` (3): `firebase`, `@supabase/*`, `convex`, `express`, `@prisma/client`, `mongoose`, `pg`, `mysql2`,
  `electron`, `@tauri-apps/*`, `msw`, `dexie`, `idb`, `appwrite`, `@clerk/*`, `next`, `@remix-run/*`, `react-native` (as the eighth search: IndexedDB,
  MSW, Tauri and Electron were rejections there).
- React 18 or 19 (3): a version range containing `18.` or `19.`; `latest` or `*` is rejected (no repository in the final ordering was affected).
- Router (4): `react-router-dom`, `react-router`, `@tanstack/react-router` or `wouter` in `package.json`.
- Requirement 2 also rejects the 11 originals of samples 1 to 10 and every repository named in the eighth search's table (27 hits).

Stage 3 ([`stage3.sh`](../../../../docs/trust/expo-sample11-search/stage3.sh), shallow clones, never installed or run) counted source lines, routes, dialogs, `alert`/`confirm`, third-party web fonts,
`fetch`/`axios`, photo hosts and `dir="rtl"` by `grep`. A repository that the counts rejected (fewer than 6 routes, no dialog file) was **checked
again by hand** with wider patterns ([`recheck.sh`](../../../../docs/trust/expo-sample11-search/recheck.sh)) when it ranked before the one taken; the reasons are in the table.

## What the search did (19 Dec 2026, this lane)

- 62 calls of the GitHub search API (the 19 topics x MIT and Apache-2.0, a second page for queries with more than 100 hits): **4,783 unique repositories**.
- Pre-filter on `package.json`: 1,881 rejected by requirement 3, 1,447 have no root `package.json` (a sample of them checked: HTTP 404), 1,064 by
  requirement 4 (no router), 116 by 7, 45 by 2, 27 excluded as used or judged before; **203 passed** (72 with a chart library).
- Stage 3 on the 203, then requirement 5 (1,500 to 9,000 lines) and the fixed ordering.

| Order group | Repository | Lines | Routes | Result |
|---|---|---|---|---|
| no alert, no chart, no web font | ThallesLana/app-todo-uai | 3466 | 7 | 3: needs its API (`src/api/http.ts`) |
| " | Zoelunels/relayforge-fe, LukasGur/zentask, Dawid-Czyzewski/TrackerProFrontend, ulabase/yoga-studio | 3744-6157 | 6-18 | 3: an API server (TrackerPro also Polish by default) |
| " | s-petr/longhabit | 6030 | 11 | 3: PocketBase backend |
| " (hand-checked) | achmadya-dev/invoice-core, Cloudzyro/template-inventory-dashboard, emanuelefavero/ex-react-task-manager, and 18 more with fewer than 6 routes, no dialog or an API | | | 4 or 3 |
| no alert, no chart, web font | clawnify/OpenEvents | 3927 | 23 | 3: own server |
| " | Faizan-khan144/northwind | 4139 | 10 | 4: forms have no visible validation message (submit returns silently) |
| " | BrunoICosta/react-recipe-finder | 8274 | 13 | 3: needs TheMealDB |
| no alert, chart | adam-ctrlc/cambio, 0xkaz/cloudflare-cost-hub, openjobspec/ojs-admin-ui | 2672-8856 | 9-19 | 3: needs an API |
| " | danilo62x/bootstrap-admin-react | 8889 | 25 | 7: Bootstrap UI kit (as its siblings in the eighth search); 6: picsum photos |
| " (hand-checked) | ashurai1/HisaabKitaab, Cop1ouss/bronx-to-180, cleven12/trailhead-landing-template | | 2-5 | 4 |
| no alert, chart, web font | VictorMoni/PocketWise | 5067 | 9 | 3: API with a token |
| " | SamisDone/KanDesk | 6267 | 4 | 3: TanStack Start server (SSR); 4: 4 routes |
| alert, no chart, no web font | Bruceqiu67/roommate-manager | 2689 | 8 | 8: Chinese |
| " | bornpheakkny/cms.v1, Zoelunels/procura-fe, azharf99/portofolio-frontend, hdprajwal/webmcp-expenses, KritishX/leeds-scraper-web-scraper | 2519-6597 | 9-21 | 3: an API server or worker |
| " | Cris223511/squeezo | 8592 | 5 | 8: Spanish; 4: 5 routes |
| " (hand-checked) | cwrigh13/FlowTracker, Seifwaelaz/url-shortener | | | 3: an API (FlowTracker mocks it only with a build variable) |
| alert, web font (hand-checked) | semajehq/semaje-web | 7658 | 15 | 3: an API |
| alert, chart (hand-checked) | mohamedsarfaras/JobPilot, terrarium-labs/krill-bill | 2335, 2398 | 5, 5 | 4 |
| alert, chart, web font | Kushan-shah/taskflow-ui | 2372 | 6 | 3: an API |
| " (hand-checked) | rapoii/Expense-Tracker, mangelsr/ExpenseTracker | 2760, 8335 | 4, 5 | 4 (rapoii also an API) |
| " | nexodesupport/hotel-website-template | 6397 | 14 | 3: own server (SSR) |
| " | **nehal13-p/ExpenseFlow** | 7835 (5,751 without tests) | 9 | **meets 1 to 8: taken** |

ExpenseFlow is in the last ordering group (it uses `alert`/`confirm`, recharts and Inter from Google Fonts): every repository that met requirements
1 to 3 and ranked before it failed a later requirement. It is **not a held-out sample** in the sense of GATE step 5: this lane chose it and has
read the earlier samples' records.

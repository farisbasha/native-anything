# Sample 8 search: criteria and ordering (written 17 Dec 2026 ~10:35Z, before opening any candidate)

Hard requirements (all, checked in this order; the first failing one rejects):
1. GitHub repo, licence MIT / Apache-2.0 / BSD-2/3 / ISC: GitHub licence field AND a LICENSE file at the pinned commit.
2. Not archived, not a fork, size < 8 MB, not used or named anywhere in rewrite-anything (proof folders, examples, docs, GATE.md).
3. React 18 or 19 web app (Vite or CRA), client only: no backend server needed, no API keys; data seeded in code or localStorage. At most one `fetch`, and the app must work without it.
4. Router with >= 6 routes; at least one form with visible validation messages; at least one in-page dialog/modal (not window.alert/confirm); lists; at least one page that scrolls past the first viewport at 384 x 762 dp.
5. Size: 1,500 to 9,000 lines of src (js/jsx/ts/tsx/css).
6. No third-party brand marks (no brand icon sets such as simple-icons, fontawesome-brands, react-icons/si|fa brand glyphs used for companies; no company logos in public/), no photos of real people (no avatar/photo hosts: randomuser.me, pravatar, unsplash, pexels, uifaces, gravatar; no portrait images in public/ or src/assets).
7. No UI-kit (MUI, Chakra, Ant, Mantine, shadcn is allowed only if it is plain Tailwind source in the repo) and no animation library; no charts library preferred (ordering).
8. Left-to-right, English UI.
9. Web pre-check (headless Chrome, 384 x 762 dp, on the judge commit): page exactly 384 dp wide, every chosen state reachable, two captures identical.

Search: GitHub search API, repositories, queries combining `react` with one of: task, todo, kanban, notes, budget, expense, inventory, recipe, library, habit, crm, contacts, invoice, events, booking, workout, journal, school, admin dashboard; `license:mit|apache-2.0`, `fork:false`, `archived:false`, `size:<8000`, pushed in 2025-2026.
Ordering (fixed before opening any): 1) no window.alert/confirm, 2) no chart library, 3) no web font loaded from a third-party host, 4) fewest lines above 1,500 (closest to Taskify's ~2,800 first: sort by |lines - 2800|). Take the first that meets every requirement. Rejections recorded with the reason.

# What the search did (17 Dec 2026, a search agent that followed the criteria above)

- 62 calls of the GitHub search API: `react <topic> license:<mit|apache-2.0> fork:false archived:false size:<8000 pushed:>=2025-01-01`, sorted by
  updated, 100 per page, a second page for the 24 queries with more than 100 hits (so the first 200 results of each). 4,775 unique repositories.
- Pre-filter on `package.json` from raw.githubusercontent.com: React 18 or 19 with Vite or CRA and a router; no UI kit, animation library, Firebase or
  Supabase; repositories with only axios, react-query or a CSS-in-JS library were checked by hand. About 570 repositories without a root `package.json`
  were not examined.
- Candidates that passed requirements 1 to 3 were shallow-cloned (never installed or run) and checked against 4 to 8 by reading the code.

| Order group | Repository | Lines | Routes | Result |
|---|---|---|---|---|
| no alert, no chart, no web font | ikasu-io/template-react-js-language-school | 2927 | 6 | 4: no dialog |
| " | Cloudzyro/template-ecommerce-admin | 2412 | 7 | 4: the only "dialog" is the mobile navigation drawer (ruling 1) |
| " | wgomaa/eyadaty-clinic-app | 2158 | 5 | 4: no dialog; 8: Arabic, right to left |
| " | ht-rnd/json-schema-editor | 3626 | 0 | 4: no router |
| " | Ziadmohamed65/react-todo-cicd, ankita-ss14/todo-list-project, ershubhamkrsahu/react-todo-app, Miguel-de-Castro/home-workout | 1773-1851 | 2-3 | 4 |
| " | Cloudzyro/template-dashboard | 1649 | 6 | 4: only the browser's own `required` bubble; drawer only |
| " | SimaKogan/vitalis | 6749 | 9 | 4: no dialog |
| " | pranavattarde/pranav-portfolio | 7755 | 5 | 4 |
| " | razazaheer12/HabitFlow | 8057 | 6 | 7: canvas-confetti (animation) |
| no alert, no chart, web font | **ashish-kr09/GROCERY-MANAGMENT-SYSTEM-** | 4723 | 10 | **meets 1 to 8: taken** |
| no alert, chart | dialarblack237/admin-dashboard, OzgurVatandas/admin-dashboard-react | 2517, 2621 | 7, 5 | 4: no dialog |
| " | itstonywhite/Admin-Dashboard | 6346 | 6 | 6: a portrait photo in `public/` |
| " | AliAl-ojeely/admin-core | 6749 | 6 | meets 1 to 8 with caveats (reserve) |
| " | danilo62x/foundation-admin-react, danilo62x/materialize-admin-react | 8893, 8905 | 26 | 7: UI kit |
| (later groups) | abderrahmane-staili/Krayin-CRM-is-Free-Open-Source | 1694 | 11 | 6: unused `public/icons.svg` with brand glyphs (ruling 2) |
| " | danilo62x/crm-react, danilo62x/school-react | 5361, 6117 | 17, 15 | 6: unsplash photos |
| " | Ameen-Babu/CAR-RENTAL | 1609 | 6 | 6: photos of branded cars |
| " | anuragverma025/campusCompass | 8225 | 7 | 6: `public/vite.svg` as favicon (ruling 2) |
| " | devrustagi/admin-analytics-dashboard | 4455 | 6 | 6: `public/icons.svg` |
| " | PreciousBharath/FITPULSE-SMART-WORKOUT-TRACKER | 4197 | 11 | meets 1 to 8 (reserve; `confirm()`, charts) |
| | others (Kaamchor-Solutions, Bruceqiu67, SManohara1, ...) | | | 4 or 8 |

About 25 more repositories in the line range failed requirement 3 (a backend, Convex, IndexedDB, MSW, Tauri or Electron).

Rulings made after candidates were opened: (1) a navigation drawer is not the required in-page dialog; (2) a third-party brand mark file in `public/`
rejects a repository whether the application uses it or not. Requirement 9 (web pre-check) is in PREREG.md.

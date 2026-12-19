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

The criteria above were committed as `a886260c` on branch `expogate7/s12-search` at 19 Dec 2026 01:26Z, before the search ran.

## What the search did (19 Dec 2026, this lane)

- 59 calls of the GitHub search API (the 19 new topics x MIT and Apache-2.0): 4,107 repositories, **3,438 not returned by the eleventh search's queries**.
- Pre-filter on `package.json` (the eleventh's `prefilter.py`): 1,223 rejected by requirement 3, 1,155 without a root `package.json`, 750 by requirement 4
  (no router), 83 by 7, 55 by 2; **172 passed** (48 with a chart library). Stage 3 and hand checks as in the eleventh search.

| Order group | Repository | Lines | Routes | Result |
|---|---|---|---|---|
| no alert, no chart, no web font | mprathirao-stack/butter-and-crumb, aligulmaliyev/admin-fe, ranajahanzaib/rc-pos, VamsiKrishnaThota03/hotel-booking, RevanthMaddala-like API apps, Ahmadns7/mercureal-pos (Supabase), lakshman-chaudhary/stay-booker, ulabase/acme-shop | | | 3: an API server, SSR server or Supabase |
| " | diegoandruccioli/hotel-pms-site, KainNhantumbo/Planner-App, Cribl-Community/cc-visicore-search-credit-usage, hm566339/fitness_microservice-react, MHMD304/ecommerce_site_in_react, LBuyana/KingClubProject, larsvanbraam/roadtrip-visualizer | | 0-5 | 4: fewer than 6 routes or no dialog |
| " | Fouad-dev101/sihati, jcamilodev-py/frontend-overtime-management, anantyan/travel-esim-mobile-clean, aysecetin/sanayi-cep, Selmen95/deskprep, id0ubl3g/tracker-bit-react, GerrardShin/harugyeol | | | 8: not English |
| " | ikasu-io/template-tanstack-hotel | 1907 | 7 | 4: no form with a validation message |
| " | disha-b19/MedSync | 4782 | many | 6: a photo of real people (`src/assets/hero-image.png`) |
| " | bloker0000/trundle | 5297 | 9 | 3: map tiles from a third-party host (maplibre, openfreemap) |
| no alert, no chart, web font | ajstarks117/paradise-nursery, Sooraj-Suresh-Dev/Denta-Dental-Clinic-Website | | | 6: unsplash photos |
| " | itsLucas02/calorie-tracker-pwa | 4460 | 9 | 6: a Google brand mark ("Continue with Google") |
| " | ionuthub/warehouse-dispatch, GarlicCoding/shop-react, Luis1Gonzalez/Enrolla2, Nima-sltn/Booking-Hotel-App, Jahanzaib-Arain24/Little-Lemon-Restaurant, MohammedAmr04/Worldwise, aiorellana502/lastmile-ops, AlbertQuarshie/fahari-grand-hotel, and others | | | 4, 8 or 3 |
| no alert, chart | FabianSiffert/nestegg-web | 2931 | 8 | 3: an API |
| " | GaberSs/financeflow | 2281 | 6 | 8: Portuguese; ruling 2: Vite's `public/icons.svg` with brand glyphs |
| " | unitenist/reformer-plates-pro, teegraphics207/netpay-ke, aniketraut16/attendence-frontend | | | 8, 4 or 3 |
| alert, no chart, no web font | 364503094/react19-shop-demo | 2851 | 8 | ruling 2: `public/icons.svg` with brand glyphs (bluesky, discord, github, x) |
| " | RevanthMaddala/courier-logistics-frontend, rkparupudi/bitebox-web, Aayush-683/facial-attendance, LipDev-sudo/plataforma-de-pedidos-online-, ihhtity/hotel, darkmusic/ai-forgot-this-frontend, AkosKappel/FakeShop, Kababey/guestle, and others | | | 3 (and 8 for two) |
| " | bhaumiksingh06221/business-web | 6129 | many | 6: unsplash photos |
| " | mildfriend3-blip/cu-jammu-attendance | 7409 | 9 | ruling 3 (below): names real staff of a real university |
| alert, no chart, web font | mkjan30/travelplan | 3407 | 8 | ruling 2: `public/icons.svg` with brand glyphs |
| " | NegadAhmed-ctrl/al-shifa-medical-clinic, roeiraz12/warehouse-orders-pwa | | | 8: right to left (Arabic, Hebrew) |
| " | ieeecsopen/Zappy | 3481 | 7 | 6: a "Zoom UI Clone" (a real company's page) |
| " | users-posts-crud, code-mentor-ui, efood, studyforge (AI key), EMS (IBM logo, API), batchday, OpenAcademy, khaapa-oss | | | 4, 3 or 6 |
| alert, chart, no web font | avivashke/VS_Shifts | 6052 | 6 | 6: a real company's logo (`src/assets/voicespin_logo2.png`) |
| alert, chart, web font | PreciousBharath/WORKSPHERE-HRMS-PORTAL | 1524 | 8 | 6: a GitHub brand mark (lucide `Github` in the top bar, hidden at phone width but in the code) |
| " | gmlnrd/warehouse-monitoring | 4276 | 10 | 8: Indonesian |
| " | **PreciousBharath/STAYNEST-HOTEL-BOOKING-APP** | 4543 | 11 | **meets 1 to 8: taken** |

**Ruling 3, made after a candidate was opened (disclosed):** an application whose data names real, identifiable private people (here a real
university's staff in a timetable) is rejected, as requirement 6 rejects their photos: their names would go into our committed trees and reports.

StayNest is by the author of the tenth sample (FitPulse) and is built from the same shell (`auth.jsx`, `toast.jsx`, `store.jsx`, `Layout.jsx`,
the same register form and toast). The criteria do not exclude an author, so it is taken; this record says so, so that nobody reads a result here
as independent of the tenth. WORKSPHERE was rejected on the strict reading of requirement 6 that the eighth search's ruling 2 set (a brand mark
in the code rejects whether or not it is drawn).

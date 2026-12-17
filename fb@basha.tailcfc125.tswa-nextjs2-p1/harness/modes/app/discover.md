---
when: phase=discover, mode=app
---
# App mode: discover

A unit is a screen. You need the original built for a simulator or device, a way to open each screen directly, and the data each screen shows.

## app.discover.01 List screens from the router and the deep links
- level: must
- check: G1

Run `rwa inventory <app dir>` and read its routes, deep-link scheme and native modules. Confirm each route in the router files and quote them as evidence.
Do: quote `app/habit/[id].tsx` for the route `/habit/[id]`.
Don't: list screens from what the running app happens to show.
Why: screens behind a tab, a modal or a dynamic route are missed by clicking around.

## app.discover.02 Find where each screen's data lives
- level: must
- check: G1

Record the storage the original reads (SQLite, AsyncStorage, MMKV, UserDefaults, a remote API) under `externals` or `reset`, with the file that opens it.
Do: quote the `openDatabase` call and its file name.
Don't: assume an empty app shows the same screens as a used one.
Why: the seed hook in phase 3 writes this storage directly.

## app.discover.03 Check the machine first
- level: should
- check: `rwa doctor` prints no FAIL line

Run `rwa doctor` (iOS) or `rwa doctor --platform android`. Fix every FAIL before G2.

## app.discover.04 Note what pixels cannot judge
- level: should
- check: review

Add an `unknowns` entry for live content (clocks, maps, video, ads, animations that loop). Each one needs a mask proposal or a reset later.

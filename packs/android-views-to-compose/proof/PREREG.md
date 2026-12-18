# Pre-registration: android-views-to-compose

This file points to the public pre-registration and gives the checker its sections. The record of what was registered, and when, is
[examples/minimal-todo-compose/PREREG.md](../../../examples/minimal-todo-compose/PREREG.md). It was merged before any port file, in
#343, and changed only by dated amendments merged in public: #383 (1), #428 (2), #445 (3), #471 (4). Where
this file and the public one differ, the public one holds.

## Application

- URL: https://github.com/avjinder/Minimal-Todo
- Commit: 83bf4c6f56b808149481b0c4b5a88e8a2215e16b (13 Nov 2018)
- Licence: MIT (licence file read, copyright 2015 Avjinder)
- Android Views and XML layouts, Java, AppCompat and Design Support Library 23.1, targetSdk 23. About 3,700 lines, 6 activities.
- Found with a GitHub search for permissively licensed Android applications written before Compose, with a list, a form and a
  dialog. It is the first and only application tried.

## Proof kind and setup

App mode, Android. Hosted emulator: API 34 `google_apis` x86_64, `pixel_2` profile, light and dark (`.github/workflows/android-proof.yml`).
The original is built in the job from its pinned source.

## What will be compared

Eight screens (first viewport), each in light and dark: 16 results.

| Screen | Route | What is on it |
|---|---|---|
| list | `/` | toolbar, list of 6 to-dos (letter circle, title, reminder time on 3), FAB |
| menu | `/menu` | the list with the overflow menu open (Settings, About) |
| add | `/add` | empty new to-do form, Remind me switch off, send FAB |
| edit | `/edit?id=…01` | the form of a to-do with a reminder: date and time fields and the reminder line |
| date | `/date?id=…01` | the date picker dialog over the edit form |
| settings | `/settings` | the Night mode preference |
| about | `/about` | icon, name, version, author, contact link |
| reminder | `/reminder?id=…03` | reminder screen: text, Snooze spinner, Remove button |

Behaviour, from amendment 1: four Maestro flows (`flows/add.yaml`, `edit-date.yaml`, `settings.yaml`, `about.yaml`), 13 checkpoints
per appearance, judged like screens.

## Pass criteria

The default Android thresholds of `rwa prove`: ink match, solid diff clusters and element frames. No waiver, mask, flat colour or
threshold change. The application passes with 16 of 16 screens and every judgeable flow checkpoint, with no failed step, in two
runs. Ten planted defects are fixed in advance, each scored caught or not by `scripts/android-defects.mjs`.

## Not compared

- scrolling below the first viewport, swipe to delete, drag to reorder, the snackbar
- the time picker, the snooze spinner's open list, notifications and alarms
- rotation, font scale, the application's 11 translations
- an AlertDialog (the application has none), a physical phone, iOS

## Amendments

- 1 (#383): the first port was a static replica with copied geometry; its numbers do not count. Behaviour flows were added.
- 2 (#428): a `waitForAnimationToEnd` before edit-date checkpoints 03 and 04, on both apps.
- 3 (#445): the `rwa-settle-insets` settle condition on the edit-date flow.
- 4 (#471): edit-date 04 is not judgeable, because the original varies (A/A: light 2 of 4, dark 2 of 5). Results are reported over 24 judgeable checkpoints.

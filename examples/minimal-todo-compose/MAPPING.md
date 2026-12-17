# Minimal-Todo: Android Views original to Jetpack Compose

Original: [avjinder/Minimal-Todo](https://github.com/avjinder/Minimal-Todo) at `83bf4c6f56b808149481b0c4b5a88e8a2215e16b` (MIT, copy in
`LICENSE-original`). Java, XML layouts, Support Library 23.1, targetSdk 23. Port: one Compose activity, Compose BOM 2024.12.01,
Kotlin 2.1.20. Pre-registration: [PREREG.md](PREREG.md). Every finding, with its run: [PORT-LOG.md](PORT-LOG.md). Rule ids are those of
[`packs/android-views-to-compose`](../../packs/android-views-to-compose).

## What the original needs to be measured

`original/original.patch` (applied by `original/build-original.sh` to a scratch clone). None of it changes how a screen looks.

1. `RwaRouteActivity`: `minimaltodo://<list|menu|add|edit|date|settings|about|reminder>[?id=]` opens a screen with the app's own
   extras; `menu` calls `Toolbar.showOverflowMenu()`, `date` clicks the date field (screens.07).
2. Release debug-signed and debuggable, for adb and the seed.
3. The google-services plugin (unpublished version) not applied; TextDrawable 1.0.1 (unpublished) compiled from its pinned source;
   a pinned JDK 8 for Gradle 4.6.

## Files

| Original | Port | Rules |
|---|---|---|
| `Main/MainActivity.java`, `MainFragment.java`, `fragment_main.xml`, `list_circle_try.xml`, `menu_main.xml` | `ListScreen`, `ListRow`, `OverflowMenu` in `Screens.kt` | widgets.01, widgets.06, widgets.09, layout.03, layout.05 |
| `AddToDo/AddToDoActivity.java`, `AddToDoFragment.java`, `fragment_add_to_do.xml` | `EditScreen`, `FormBox`, `Field`, `DateField`, `SwitchCompat` in `Screens.kt` | layout.01, layout.02, layout.06, layout.08, widgets.03, widgets.04, text.10 |
| MaterialDateTimePicker 1.5.1 `DatePickerDialog`, `MonthView`, `SimpleMonthView` (library) | `DatePicker.kt` | widgets.08, widgets.10, layout.07, text.08 |
| `Settings/SettingsActivity.java`, `SettingsFragment.java`, `xml/preferences_layout.xml` | `SettingsScreen` | widgets.07 |
| `About/AboutActivity.java`, `fragment_about.xml` | `AboutScreen` | text.01 |
| `Reminder/ReminderActivity.java`, `ReminderFragment.java`, `fragment_reminder.xml`, MaterialSpinner 1.1.0 | `ReminderScreen` | widgets.02 |
| `Utility/StoreRetrieveData.java`, `ToDoItem.java`, theme and night-mode preferences | `Store.kt` | screens.02, screens.04, screens.06 |
| TextDrawable `buildRound` | `LetterCircle` in `Kit.kt` | widgets.09 |
| every TextView | `ViewText.kt` (same as the pack's snippet) | text.01 to text.07 |
| several Activities with Intent extras | `MainActivity.kt` (one Activity, `RwaRoute`) | screens.01 |

## Run it

```sh
gh workflow run android-proof.yml -f config=examples/minimal-todo-compose/rewrite-anything.config.json -f flutter=false \
  -f env_prefix=MINIMAL_TODO -f original_build='bash examples/minimal-todo-compose/original/build-original.sh' \
  -f source_repo=https://github.com/avjinder/Minimal-Todo -f source_sha=83bf4c6f56b808149481b0c4b5a88e8a2215e16b \
  -f emu_profile=pixel_2 -f appearance=light -f from_framework=android-views -f to_framework=jetpack-compose
```

Add `-f appearance=dark` for the dark run and `-f defects=true` for the planted defects ([defects.json](defects.json)).

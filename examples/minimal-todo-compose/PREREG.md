# Minimal-Todo, Android Views to Jetpack Compose: pre-registration

Written 17 December 2026, before the port shows any screen. The original was built and captured on the hosted emulator
to choose the screens and to check that each one can be reached; the port at this point is an empty Gradle scaffold and a
storage class (`app/.../Store.kt`, the original's JSON file and preference names), never built or captured.

Why: the first proof of the `android-views-to-compose` pack. Classic Android: XML layouts, Activities and Fragments, Java,
the Support Library (`android.support.*`), a RecyclerView, a form, a library dialog, a PreferenceFragment.

## Application

- [avjinder/Minimal-Todo](https://github.com/avjinder/Minimal-Todo), pinned at `83bf4c6f56b808149481b0c4b5a88e8a2215e16b` (13 Nov 2018).
  MIT (licence file read, copyright 2015 Avjinder). About 3,700 lines of Java and XML, 6 activities, targetSdk 23, minSdk 16.
- Found with a GitHub search for permissively licensed Android applications (MIT, Apache-2.0) with a list, a form and a dialog,
  written before Compose. Read and passed over: `dgewe/Notes-App-Android` (MIT, Kotlin; three themes that are all dark, fonts
  downloaded at run time from Play services) and `JavokhirJambulov/Notes-App-Android` (Apache-2.0; needs a Firebase project to
  sign in). Neither was built, captured or ported; this is the first and only application tried.
- Not in this repository before: no earlier proof, example or pack uses it.

## Build-time edits to the original (`original/original.patch`, `original/build-original.sh`)

None changes how a screen looks. Each is listed again in the port's `MAPPING.md`.

1. **Route hook** (`RwaRouteActivity`, a `Theme.NoDisplay` activity on `minimaltodo://<screen>[?id=<to-do id>]`). It starts the
   screen's activity with the same extras the application's own code passes. Where it differs from real navigation:
   `add` gets the default to-do colour instead of a random one (the colour is not drawn on that screen); `add`, `edit`, `date`,
   `reminder`, `settings` and `about` open without the list activity underneath (the screens are full-screen, nothing of it shows);
   `menu` opens the overflow menu 300 ms after the list starts (`Toolbar.showOverflowMenu`); `date` taps the date field once the
   form is laid out (`performClick`), which opens the picker exactly as a tap does.
2. **Release build debug-signed and debuggable**, so adb installs it and the seed writes its data with `run-as`.
3. **google-services Gradle plugin not applied.** The version it names (1.3.0-beta1) is no longer published; the plugin only turns
   `google-services.json` (made for another package name) into string resources. Analytics reads `res/xml/global_tracker.xml`,
   whose tracking id is the placeholder `UA-00000000-0`, so no hit reaches anyone.
4. **TextDrawable** (the letter circles of the list): the 1.0.1 artifact is gone from every Maven repository, so the build compiles
   the library's source at `amulyakhare/TextDrawable@558677ea31` (MIT), the repository's last commit. Version 1.0.1 is not tagged
   there; this is the only commit that has `ColorGenerator.MATERIAL`, which the application calls, and `TextDrawable.java` is the same
   since the 1.0 commits. Whether the published 1.0.1 artifact was built from exactly this commit cannot be checked any more.
5. **JDK 8** (Gradle 4.6, Android Gradle plugin 3.2.1): fetched by the script, Temurin 8u432-b06, SHA-256 checked.

## Device

Hosted `ubuntu-latest`, Android emulator API 34 `google_apis` x86_64, profile **pixel_2** (1080 x 1920, 420 dpi), `android-proof.yml`
with `emu_profile=pixel_2`. Why not the default Pixel 6: Android letterboxes an application that targets SDK < 26 at a 1.86 aspect
ratio on a taller screen; on a 16:9 screen it fills the screen as on the phones it was written for. Android's "built for an older
version" warning is acknowledged once by the driver after install (PR #341); a capture under any system dialog fails.
Emulator captures; never mixed with phone captures.

## Data

`seed/seed.mjs` writes the same `files/todoitems.json` (six to-dos, three with a reminder in 2030, fixed colours and ids) and the
same theme preferences into both applications. The port keeps the original's storage format, so the same files serve both.
The application has its own Night mode setting (Settings) and ignores the system's: the seed turns it on when the device is dark.

## What the original's captures show (runs 49977138077 light, 49977176382 dark)

All 8 screens on both appearances, with the driver fix of PR #341: no system warning, no letterboxing. Noise floor of the original,
3 captures per screen: **100 % ink, 0 px largest cluster, 0 dp frame delta on all 16**. Facts of the original the port must keep:

- In light mode the add and edit screens are still dark below the toolbar: the manifest theme is `CustomStyle.DarkTheme` and the
  fragment calls `setTheme` after the window is made, so only the reminder row's icon and text colours follow the light setting.
- The edit and add forms focus the title and force the soft keyboard; with the emulator's hardware keyboard only Android's
  keyboard bar (down arrow and keyboard switcher) appears at the bottom. The caret did not show in any of the 3 captures.
- The date picker exposes its month grid to accessibility as one node per day ("01 March 2030" ...), so the days have frames.

## Screens (first viewport), light and dark: 16 results

| Screen | Route | What is on it |
|---|---|---|
| list | `/` | toolbar, RecyclerView of 6 to-dos: letter circle, title, reminder time on 3 of them; FAB |
| menu | `/menu` | the list with its overflow menu open (Settings, About) |
| add | `/add` | empty new to-do form: title and description fields, Remind me switch off, send FAB |
| edit | `/edit?id=…01` | the form of a to-do with a reminder: date and time fields and the reminder line shown |
| date | `/date?id=…01` | the date picker dialog (wdullaer MaterialDateTimePicker 1.5.1) over the edit form |
| settings | `/settings` | the PreferenceFragment with the Night mode checkbox |
| about | `/about` | icon, name, version, author, contact link |
| reminder | `/reminder?id=…03` | reminder screen: to-do text, Snooze spinner, Remove button |

**There is no AlertDialog in this application.** The dialog here is a library DialogFragment whose month grid is drawn on a canvas:
the accessibility tree does not see the day numbers, so they are compared by pixels only. Rules for porting `AlertDialog` are not
tested by this proof.

## What counts

A screen passes only with the default Android thresholds of `rwa prove` (ink match against the original, solid diff clusters,
element frames), no waiver, no mask, no flat colour and no threshold change. The noise floor of the original is measured in the
same run. The title field of `add` and `edit` holds a blinking caret (two frames alternated in the earlier probe, none in the
3 noise captures); it is measured by the noise floor, never masked.

The proof is the hosted run on `main`, all screens, light, and then dark, with the original built in the job. The application passes
with 16 of 16. Otherwise it fails and is reported with the numbers as they are. A ledger run is made only when every screen passes.

Rules for the run: the port is written from the pack's files and the original's source. The numbers of the first complete run are
kept before any fix. Every place where the pack was wrong or silent goes into the port log and becomes a rule with its evidence.
No comparator, driver threshold, screen list or route change after the port starts; a necessary one is reported here as a deviation.

## Planted defects (fixed now)

Each is a build-time switch of the port (`RWA_DEFECT=<id> ./build.sh`), built and proved alone on the screen it touches, light.
Caught = that screen does not pass AND the failure points at the defect: a reason names the element, or a solid diff cluster overlaps
the region listed in [defects.json](defects.json) (`scripts/android-defects.mjs`). A defect whose run is missing is an error. The faithful build must pass.

| Id | Screen | Defect |
|---|---|---|
| d1-circle-colour | list | the first to-do's letter circle in another Material colour |
| d2-no-time | list | the reminder time line of the first to-do not shown |
| d3-row-height | list | rows 56 dp instead of `?android:listPreferredItemHeight` (64 dp on this device) |
| d4-fab-margin | list | the FAB 24 dp from the edges instead of 16 dp |
| d5-menu-order | menu | About above Settings |
| d6-hint | add | the title hint "Name" instead of "Title" |
| d7-switch-off | edit | the Remind me switch off although the to-do has a reminder |
| d8-wrong-day | date | the picker selects the 15th instead of the 14th |
| d9-summary | settings | the Night mode summary text of the other state |
| d10-remove-colour | reminder | the Remove button in the accent colour instead of the primary one |

## Not covered

Scrolling below the first viewport, swipe to delete and drag to reorder, the snackbar after a delete, the time picker, the snooze
spinner's open list, notifications and alarms, rotation, font scale, other locales (the application has 11 string translations),
an AlertDialog, a physical phone, iOS.

## Amendment 1 (17 December 2026, before any run of the rewritten port)

Written after review. The port that produced 15 of 16 on the lane branch (runs 50009525925 and 50009556985) was a static visual replica.
It had no behaviour, its geometry was tuned to one device, and its accessibility frames were placed at coordinates read from the
original's captures. **Those numbers do not count** and are not published as evidence. The port is rewritten under these rules:

1. **No number read from a capture of the original goes into the port's code.** Layout comes from the original's XML and resources
   (dp, weights, padding, gravity, styles of the Support Library 23.1 and the platform) through Compose layout. Measured *platform rules*
   are allowed because they are general and named in the pack's mappings: whole-pixel XML text sizes, 16 dp popup and dialog elevation,
   `Editor`'s caret, and so on. Captures may be looked at while writing, never copied.
2. **Behaviour is part of the proof.** The rewritten port must navigate, add, edit and save, use the date picker, act on menu items and
   change settings. Four Maestro flows, judged by `rwa flows run` on the same hosted runs (`android-proof.yml`, input `flows`, #381):

| Flow | Checkpoints (each judged like a screen) | Also required |
|---|---|---|
| [flows/add.yaml](flows/add.yaml) | 01-list, 02-add-empty, 03-title-typed | the new to-do is on the list after send (assert; its circle colour is random in the original) |
| [flows/edit-date.yaml](flows/edit-date.yaml) | 01-edit, 02-picker, 03-edit-new-date, 04-list-updated | every step runs on the port |
| [flows/settings.yaml](flows/settings.yaml) | 01-menu, 02-settings, 03-settings-switched, 04-list-switched | |
| [flows/about.yaml](flows/about.yaml) | 01-about, 02-list | |

13 checkpoints per appearance, light and dark: 26 flow results next to the 16 screen results. The application passes only with **16 of
16 screens and 26 of 26 checkpoints**, with no failed step. The first complete run of the rewritten port is reported as it is. Screens,
defects and thresholds are unchanged.

## Amendment 2 (17 December 2026, after iteration 5, before iteration 8)

A settle step, not a change of what is judged. In iteration 5 (run 50055043568, light) the original's checkpoint 04 of
`flows/edit-date.yaml` was captured while its list window had no system-bar inset yet: every node of the original hierarchy sat
63 px (the status bar) higher than in the dark run 50055080079. Two equal screenshots in a row had passed it as stable. The flow
now waits with Maestro `waitForAnimationToEnd` (timeout 5000 ms) after the picker's OK and after the save tap, before checkpoints
03 and 04. The step is in the flow file, so the original and the port run it alike. Checkpoints, thresholds and screens are
unchanged. A failure is resolved only when a run with this flow passes.

## Amendment 3 (17 December 2026, after iteration 8, before iteration 9)

A second settle condition, still not a change of what is judged. With amendment 2's 5000 ms `waitForAnimationToEnd`, the
original's checkpoint 04 still landed in light with its list window under the status bar (run 50071274654: `DecorView`
`[0,0][1080,1857]`, content at y 0). `flows/edit-date.yaml` now carries the Maestro tag `rwa-settle-insets`. Before every capture
of the flow, on the original and the port alike, rwa waits up to 10 s until the app's content root (`android:id/content`)
starts at the bottom of the status bar. The system reports that bottom at run time (`dumpsys window`). No number comes from a capture.
The condition comes with the flow-runner change that reads the tag (a separate pull request). If the original still
lands in the no-inset state after it, the run records `"settled": false`. The checkpoint stays failing, with the original's own
nondeterminism as the reason, and is not excused. Whether to replace that checkpoint is decided in a later public amendment.

## Amendment 4 (17 December 2026, after the A/A measurement, before the next judged run)

**Checkpoint `edit-date` 04-list-updated is not judgeable: the original varies (A/A: light 2 of 4 captures without the system-bar
inset, dark 2 of 5).** The original was run alone through `flows/edit-date.yaml`, with amendments 2 and 3, on the hosted emulator:

| Run | Light: the original at 04 | Dark: the original at 04 |
|---|---|---|
| it9 (50081587716 / 50082490267) | no inset (content top 0 px) | settled (63 px) |
| it10 (50090837077 / 50090878174) | the original's own step failed, no capture | no inset (0 px) |
| A/A 1 (50097194738 / 50097247155) | no inset (0 px) | settled (63 px) |
| A/A 2 | settled (63 px) | no inset (0 px) |
| A/A 3 | settled (63 px) | settled (63 px) |

Data, with run ids and capture hashes: [aa/edit-date-04.json](aa/edit-date-04.json). The captures of one state agree with each other,
and the two states differ over the whole screen. The original lands in either one, so no port can match it on every run. The rule
is the general one in `docs/flows.md` ("When the original varies"). The other 12 checkpoints, the 16 screens, the thresholds
and the planted defects are unchanged. Results now read **"N of 12 judgeable checkpoints, 1 excluded because the original varies"** per
appearance: 24 judgeable flow results with 16 screen results. The checkpoint stays in the flow and is still captured and reported. It
is judged again if later A/A runs agree.

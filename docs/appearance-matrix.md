# Appearance matrix

A port that looks right in light mode, at the default text size, in English, can still break in dark mode, with large
text, or in a right-to-left language. `rwa matrix` runs the same screens under several **variants** (appearance x text
size x language) and groups the results by variant, in an optional `variants` block of the proof report. The original is
recaptured under each variant, so both apps are always compared under the same settings.

## Configure

```json
"matrix": {
  "appearance": ["light", "dark"],
  "fontScale": [1, 1.3, 2],
  "locale": ["en", "ar"]
}
```

The default expands to **5 variants**: the base (light, x1, `en`) plus dark, x1.3, x2 and Arabic one at a time, because
every variant is a full proof pass on a device. `"strategy": "cross"` runs every combination (12 here; refused above
`maxVariants`, default 12). `"variants": [{"appearance": "dark", "fontScale": 1.3, "locale": "ar"}]` lists exactly the
ones you want. Variant ids look like `dark-f1.3-ar`.

```
rwa matrix plan --config rewrite-anything.config.json     # list variants and the exact device commands, change nothing
rwa matrix run today habit --variant dark-f1-en,light-f2-en
rwa matrix report --report proof-report.v0.json           # rebuild from disk, add the variants block
```

Each variant has its own references and runs under `<outDir>/variants/<id>/`, so `rwa report` boards work per variant.
Exit codes: 0 every variant passes, 2 a difference.

**Flats and appearance.** A variant keeps the config's `flats`, which are the surface colours of the config's own
appearance. In another appearance they match no surface, and the judge's flats guard fails every screen of that variant
with a config error (it would otherwise judge dark captures with light surface colours, see
[ink-consistency](trust/ink-consistency.md)). `rwa matrix plan` and `run` warn about it up front. Prove another appearance
with its own config and its own flats (for example `rewrite-anything.dark.config.json`), or use `"flats": "auto"`.

## What the drivers do

| Setting | iOS simulator | Android device |
|---|---|---|
| Appearance | `simctl ui <udid> appearance dark` | `cmd uimode night yes` |
| Text size | `simctl ui <udid> content_size <category>`: x1 `large`, x1.3 `extra-extra-extra-large`, x2 `accessibility-large` (nearest Dynamic Type category, named in the report) | `settings put system font_scale 1.3` |
| Language | `defaults write -g AppleLanguages` / `AppleLocale` in the simulator, then a restart (the language is read at boot) | `cmd locale set-app-locales <package> --locales ar` for both apps (Android 13+; the device language is untouched) |
| Restore | text size `large`, appearance light, language defaults deleted, simulator shut down | saved device state restored (night mode, font scale, demo mode), app languages cleared |

Right-to-left follows the language (`ar`, `he`, `fa`, `ur`, ...): the layout mirrors when the app supports it.

## What it does not cover

- Only the listed variants. The default varies one axis at a time, so a bug that needs dark mode **and** x2 text is not
  found unless you list that variant.
- The first viewport of each screen. Large text mostly breaks things by overflowing below it: combine with a flow that
  scrolls ([flows](flows.md)).
- iOS has twelve text-size steps, Android a continuous scale; "x1.3" is the nearest step on iOS and the report says which.
- A different iOS runtime has different system fonts and chrome: never compare captures from different runtimes.

## Evidence

The device commands are covered by unit tests that check the exact commands, not by a device. The first live results come
from the **iOS proof** workflow (`matrix` input); a run records the simulator runtime and what the commands did. Until a
report is committed, the README does not claim a matrix match.

## Add a variant axis

An axis is a field of `Variant` (`src/modes/app/matrix/variants.ts`), an `expandMatrix` rule, and one command builder per
platform (`drivers/ios/appearance.ts`, `drivers/android/appearance.ts`) with a unit test of the exact commands.

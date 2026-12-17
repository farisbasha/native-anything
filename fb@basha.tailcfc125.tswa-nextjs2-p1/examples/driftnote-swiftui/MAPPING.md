# Driftnote -> SwiftUI mapping

Original: [kelvinagyareyeboah/Driftnote](https://github.com/kelvinagyareyeboah/Driftnote) at
`daccc98c084e329bdb5a4d86e68f7bf20590e1f3` (MIT, Copyright (c) 2026 Kelvin Agyare Yeboah; see
`LICENSE-driftnote` and [LICENSES.md](LICENSES.md)). Only local changes to the original: `ios.bundleIdentifier` and
`android.package` in `app.json` (needed by `expo prebuild`). No images or fonts from the original are used here; the
icons are the same Feather font the original loads through `@expo/vector-icons`.

## Files

| Original | SwiftUI |
|---|---|
| `src/constants/theme.ts` | `Sources/Theme.swift` |
| `src/types/note.ts`, `src/store/*`, `src/services/*` | `Sources/Model.swift` (`Store`, `formatRelativeTime`) |
| `app/_layout.tsx`, `app/(tabs)/_layout.tsx` | `Sources/App.swift` (`Route`, `Router`, `RootView`), `TabBar` in `Sources/UI.swift` |
| `src/components/{SyncDot,StatusPill,NoteCard}.tsx` | `Sources/UI.swift`, `Sources/EditorScreen.swift`, `Sources/NotesScreen.swift` |
| `@expo/vector-icons` Feather | `Sources/Feather.swift`, `Sources/FeatherGlyphs.swift` + the same `Feather.ttf` (copied at build time) |
| `src/screens/NotesListScreen.tsx` | `Sources/NotesScreen.swift` |
| `src/screens/SearchScreen.tsx` | `Sources/SearchScreen.swift` |
| `src/screens/SyncStatusScreen.tsx` | `Sources/SyncScreen.swift` |
| `src/screens/SettingsScreen.tsx` | `Sources/SettingsScreen.swift` |
| `src/screens/NoteEditorScreen.tsx` | `Sources/EditorScreen.swift` |
| `src/screens/VersionHistoryScreen.tsx` | `Sources/HistoryScreen.swift` |
| `src/screens/TrashScreen.tsx` | `Sources/TrashScreen.swift` |
| (layout helpers) | `Sources/RNLayout.swift` (pack snippet + `RNSwitchTrack`, `RNTextArea`) |

## Native modules

| Package | Replacement | Status |
|---|---|---|
| expo-router (tabs + stack) | `Route` enum + `Router`, custom `TabBar` | ported (no transitions) |
| expo-sqlite | `Documents/notes.json`, same fields as the `notes` table | ported (read only) |
| async-storage (settings, auth) | `Documents/settings.json`, `auth.json` | ported (read only) |
| react-native-svg (illustrations) | none: only the empty-state illustrations use it | not ported |
| expo-haptics, expo-network, expo-status-bar | none | not ported (still captures) |
| react-native-reanimated (splash) | none | splash and onboarding not ported |

## Not ported / known differences

- Splash, onboarding and auth screens (animation / form states not compared); the sync conflict modal; the version
  preview modal; typing and every write path (notes are read from the seeded file, nothing is saved).
- Only the first viewport of each screen is compared.
- Light theme only in the first board.

## Hosted proof result (16 Dec 2026)

Hosted macOS runner (`macos-26`, iPhone 16 simulator, light, first viewport), board in `proof-hosted/light`:
notes 99.90, search 99.79, sync 99.96, settings 99.98, editor 99.18, history 99.08 and trash 99.44: all seven pass
(run 49900240589). Notes was CLOSE with a 175 px² flat-colour difference; it was not the tab labels but the floating
button: a shadow on the whole button also fell on the fill from the glyph, so the shadow now sits on the circle only
(pack rule box.12). The editor's original screen reports no accessibility elements, so its frames are not
compared. The judge self-test on six of the screens is in `trust/selftest.md`.
